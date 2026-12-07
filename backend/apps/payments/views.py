import logging

import stripe
from django.conf import settings
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.verification import is_verified
from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer

from . import stripe_service as svc

logger = logging.getLogger(__name__)
PAYABLE = {"requires_payment_method", "requires_confirmation", "requires_action"}


def payment_payload(order, intent):
    return {
        "order": OrderSerializer(order).data,
        "payment": {
            "client_secret": intent.client_secret,
            "publishable_key": settings.STRIPE_PUBLISHABLE_KEY,
            "amount": intent.amount,
            "currency": intent.currency,
        },
    }


class PayOrderView(APIView):
    """(Re)prend le paiement d'une commande en attente : renvoie le client_secret Stripe."""

    permission_classes = [IsAuthenticated]

    def post(self, request, number):
        if not is_verified(request.user):
            return Response({"detail": "email_not_verified"}, status=status.HTTP_403_FORBIDDEN)
        order = get_object_or_404(Order, number=number, user=request.user)
        if svc.too_many_failures(request.user):
            return Response({"detail": "too_many_failed_payments"}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        if order.paid_at:
            return Response({"detail": "already_paid"}, status=status.HTTP_409_CONFLICT)
        if order.status != Order.Status.PENDING:
            return Response({"detail": "not_payable"}, status=status.HTTP_409_CONFLICT)
        try:
            intent = svc.retrieve_intent(order.payment_intent_id) if order.payment_intent_id else None
            if intent is not None and svc.sync_order_from_intent(order, intent):
                return Response({"detail": "already_paid"}, status=status.HTTP_409_CONFLICT)
            if intent is None or intent.status not in PAYABLE:
                order.payment_intent_id = ""
                intent = svc.create_intent(order)
        except svc.PaymentNotConfigured:
            return Response({"detail": "payment_not_configured"}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except stripe.StripeError:
            logger.exception("Erreur Stripe (paiement %s)", number)
            return Response({"detail": "payment_provider_error"}, status=status.HTTP_502_BAD_GATEWAY)
        order.refresh_from_db()
        return Response(payment_payload(order, intent))


class PaymentStatusView(APIView):
    """Vérifie directement auprès de Stripe (complément au webhook) et renvoie la commande."""

    permission_classes = [IsAuthenticated]

    def get(self, request, number):
        order = get_object_or_404(Order, number=number, user=request.user)
        if not order.paid_at and order.payment_intent_id:
            try:
                svc.sync_order_from_intent(order, svc.retrieve_intent(order.payment_intent_id))
                order.refresh_from_db()
            except (svc.PaymentNotConfigured, stripe.StripeError):
                logger.warning("Vérification du paiement %s impossible", number)
        return Response(OrderSerializer(order).data)


@csrf_exempt
@require_POST
def stripe_webhook(request):
    """Webhook Stripe : signature vérifiée, traitement idempotent."""
    try:
        event = svc.construct_event(request.body, request.headers.get("Stripe-Signature"))
    except (ValueError, stripe.SignatureVerificationError):
        return HttpResponse(status=400)

    intent = event.data.object
    if event.type == "payment_intent.succeeded":
        number = svc.order_number_of(intent)
        order = Order.objects.filter(number=number, payment_intent_id=intent.id).first()
        if order:
            try:  # recharge l'intent avec la carte utilisée (marque, 4 derniers chiffres)
                intent = svc.retrieve_intent(intent.id)
            except Exception:
                pass
            svc.sync_order_from_intent(order, intent)
    elif event.type == "payment_intent.payment_failed":
        error = getattr(intent, "last_payment_error", None)
        order = Order.objects.filter(payment_intent_id=intent.id).first()
        if order:
            svc.record_failure(order, getattr(error, "message", "") or "")
    return HttpResponse(status=200)
