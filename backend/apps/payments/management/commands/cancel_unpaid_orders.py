"""Annule les commandes non payées après le délai (remet le stock, annule le PaymentIntent).
À planifier (cron) toutes les 15 minutes :  python manage.py cancel_unpaid_orders"""
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.orders.models import Order
from apps.payments import stripe_service as svc


class Command(BaseCommand):
    help = "Annule les commandes en attente de paiement depuis trop longtemps."

    def handle(self, *args, **opts):
        limit = timezone.now() - timedelta(minutes=settings.PAYMENT_TIMEOUT_MINUTES)
        stale = Order.objects.filter(
            status=Order.Status.PENDING, paid_at__isnull=True, created_at__lt=limit
        ).exclude(payment_intent_id="")
        count = 0
        for order in stale:
            try:  # dernière vérification : le paiement a peut-être réussi sans webhook
                if svc.sync_order_from_intent(order, svc.retrieve_intent(order.payment_intent_id)):
                    continue
            except Exception:
                pass
            svc.cancel_intent(order.payment_intent_id)
            order.set_status(Order.Status.CANCELLED)
            count += 1
        self.stdout.write(f"{count} commande(s) non payée(s) annulée(s).")
