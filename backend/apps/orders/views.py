import logging
from decimal import Decimal

import stripe
from django.db import transaction

from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.accounts.verification import is_verified
from config.throttling import UserThrottle
from apps.catalog.models import Product

from apps.payments import stripe_service as svc
from apps.payments.views import payment_payload

from .models import Order
from .serializers import CheckoutSerializer, QuoteSerializer

logger = logging.getLogger(__name__)
from .services import compute_totals


class CheckoutThrottle(UserThrottle):
    scope = "checkout"
    rate = "30/hour"


class CheckoutView(APIView):
    """Création d'une commande depuis le panier + PaymentIntent Stripe (carte uniquement).

    Prix, taxes et stock sont recalculés côté serveur. La commande reste « en attente de
    paiement » (stock réservé) jusqu'à confirmation de Stripe."""

    permission_classes = [IsAuthenticated]  # un compte client est obligatoire pour commander
    throttle_classes = [CheckoutThrottle]

    def post(self, request):
        if svc.too_many_failures(request.user):
            return Response({"detail": "too_many_failed_payments"}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        if not is_verified(request.user):
            return Response({"detail": "email_not_verified"}, status=status.HTTP_403_FORBIDDEN)
        if not svc.is_configured():
            return Response({"detail": "payment_not_configured"}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        serializer = CheckoutSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        # Une seule commande non payée à la fois : les tentatives abandonnées sont annulées (stock libéré)
        for previous in Order.objects.filter(user=request.user, status=Order.Status.PENDING, paid_at__isnull=True).exclude(payment_intent_id=""):
            svc.release_unpaid(previous)

        try:
            with transaction.atomic():
                order = serializer.save(user=request.user)
                intent = svc.create_intent(order)
        except stripe.StripeError:
            logger.exception("Création du paiement Stripe impossible")
            return Response({"detail": "payment_provider_error"}, status=status.HTTP_502_BAD_GATEWAY)
        order.refresh_from_db()
        return Response(payment_payload(order, intent), status=status.HTTP_201_CREATED)


class QuoteView(APIView):
    """Calcule sous-total, livraison et taxes pour un panier."""

    def post(self, request):
        s = QuoteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        prices = dict(
            Product.objects.filter(
                pk__in=[l["product_id"] for l in s.validated_data["items"]], is_active=True
            ).values_list("pk", "price")
        )
        subtotal = sum(
            (prices.get(l["product_id"], Decimal("0")) * l["quantity"] for l in s.validated_data["items"]),
            Decimal("0"),
        )
        return Response(compute_totals(subtotal, s.validated_data["province"]), status=status.HTTP_200_OK)
