"""Intégration Stripe — paiement par carte de crédit uniquement.

Toute la logique d'appel à Stripe est ici, pour être facile à simuler dans les tests.
"""
import logging
from decimal import Decimal

import stripe
from django.conf import settings
from django.db import transaction
from django.utils import timezone

logger = logging.getLogger(__name__)


class PaymentNotConfigured(Exception):
    pass


class PaymentError(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.STRIPE_SECRET_KEY and settings.STRIPE_PUBLISHABLE_KEY)


def client() -> stripe.StripeClient:
    if not is_configured():
        raise PaymentNotConfigured()
    kwargs = {}
    if settings.STRIPE_API_BASE:  # ex. stripe-mock en développement / tests d'intégration
        kwargs["base_addresses"] = {"api": settings.STRIPE_API_BASE}
    return stripe.StripeClient(settings.STRIPE_SECRET_KEY, **kwargs)


def to_cents(amount: Decimal) -> int:
    return int((Decimal(amount) * 100).quantize(Decimal("1")))


def create_intent(order) -> "stripe.PaymentIntent":
    """Crée le PaymentIntent (carte uniquement) pour le montant total de la commande."""
    intent = client().v1.payment_intents.create(
        params={
            "amount": to_cents(order.total),
            "currency": settings.SHOP["CURRENCY"].lower(),
            "allowed_payment_method_types": ["card"],  # carte de crédit uniquement (API 2026-11+)
            "receipt_email": order.email,
            "description": f"Commande {order.number}",
            "metadata": {"order_number": order.number, "order_id": str(order.pk), "user_id": str(order.user_id or "")},
        },
        options={"idempotency_key": f"order-{order.number}-intent"},
    )
    order.payment_intent_id = intent.id
    order.save(update_fields=["payment_intent_id", "updated_at"])
    return intent


def retrieve_intent(intent_id: str):
    return client().v1.payment_intents.retrieve(intent_id, params={"expand": ["latest_charge"]})


def cancel_intent(intent_id: str) -> None:
    try:
        client().v1.payment_intents.cancel(intent_id)
    except Exception:  # déjà annulé / payé : sans conséquence
        logger.info("Annulation du PaymentIntent %s ignorée", intent_id)


def release_unpaid(order) -> bool:
    """Annule une commande non payée (stock remis, PaymentIntent annulé) — seulement après avoir
    vérifié chez Stripe qu'elle n'a pas été payée entre-temps. Renvoie True si elle a été annulée."""
    from apps.orders.models import Order

    try:
        intent = retrieve_intent(order.payment_intent_id)
        if sync_order_from_intent(order, intent):
            return False  # payée sans que le webhook soit encore passé : on la garde
        if intent.status in ("succeeded", "processing"):
            return False  # paiement en cours ou à vérifier : surtout ne pas annuler
        client().v1.payment_intents.cancel(order.payment_intent_id)
    except stripe.StripeError:
        try:  # l'annulation a pu échouer parce que le client vient de payer
            if sync_order_from_intent(order, retrieve_intent(order.payment_intent_id)):
                return False
        except stripe.StripeError:
            pass
        logger.warning("Commande %s non libérée : état du paiement inconnu", order.number)
        return False
    order.set_status(Order.Status.CANCELLED)
    return True


def refund(order) -> None:
    try:
        client().v1.refunds.create(
            params={"payment_intent": order.payment_intent_id},
            options={"idempotency_key": f"order-{order.number}-refund"},
        )
    except stripe.StripeError as e:
        raise PaymentError(str(e)) from e


def order_number_of(intent) -> str | None:
    """N° de commande stocké dans les métadonnées du PaymentIntent.
    Les objets de stripe-python ne sont pas des dict : pas de .get(), on lit par clé."""
    try:
        return intent.metadata["order_number"]
    except (KeyError, TypeError, AttributeError):
        return None


@transaction.atomic
def sync_order_from_intent(order, intent) -> bool:
    """Marque la commande payée si le PaymentIntent a réussi et correspond exactement
    (montant, devise, n° de commande). Idempotent. Renvoie True si la commande est payée."""
    from apps.orders.models import Order

    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.paid_at:
        return True
    if intent.status != "succeeded":
        return False
    if (
        intent.amount != to_cents(order.total)
        or intent.currency != settings.SHOP["CURRENCY"].lower()
        or order_number_of(intent) != order.number
    ):
        logger.error("PaymentIntent %s ne correspond pas à la commande %s", intent.id, order.number)
        return False

    charge = getattr(intent, "latest_charge", None)
    card = None
    if charge is not None and not isinstance(charge, str):
        details = getattr(charge, "payment_method_details", None)
        card = getattr(details, "card", None) if details else None

    order.paid_at = timezone.now()
    order.payment_intent_id = intent.id
    order.card_brand = getattr(card, "brand", "") or ""
    order.card_last4 = getattr(card, "last4", "") or ""
    if order.status == Order.Status.PENDING:
        order.status = Order.Status.PAID
    order.save()
    return True


def construct_event(payload: bytes, signature: str | None):
    return stripe.Webhook.construct_event(payload, signature, settings.STRIPE_WEBHOOK_SECRET)
