import logging

from django.conf import settings
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework.views import APIView

from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer

from . import verification
from .serializers import AccountSerializer, PasswordChangeSerializer, RegisterSerializer, tokens_for


logger = logging.getLogger(__name__)


class RegisterThrottle(AnonRateThrottle):
    rate = "10/hour"


class VerifyThrottle(UserRateThrottle):
    rate = "30/hour"


class RegisterView(APIView):
    """Création d'un compte client — renvoie directement les jetons (connexion automatique)."""

    throttle_classes = [RegisterThrottle]

    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.save()
        try:
            verification.send_code(user)
        except Exception:  # le compte est créé ; le client pourra redemander un code
            logger.exception("Envoi du code de vérification impossible (%s)", user.email)
        return Response({**tokens_for(user), "user": AccountSerializer(user).data}, status=status.HTTP_201_CREATED)


class VerifyEmailView(APIView):
    """Valide le code à 6 caractères reçu par courriel."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [VerifyThrottle]

    def post(self, request):
        if verification.is_verified(request.user):
            return Response(AccountSerializer(request.user).data)
        try:
            verification.verify(request.user, str(request.data.get("code", "")))
        except verification.VerificationError as e:
            return Response({"code": [e.code], **e.extra}, status=status.HTTP_400_BAD_REQUEST)
        request.user.refresh_from_db()
        return Response(AccountSerializer(request.user).data)


class ResendCodeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if verification.is_verified(request.user):
            return Response({"detail": "already_verified"})
        try:
            verification.send_code(request.user)
        except verification.VerificationError as e:
            return Response({"detail": e.code, **e.extra}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        return Response({"detail": "sent", "retry_after": settings.EMAIL_CODE["RESEND_SECONDS"]})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(AccountSerializer(request.user).data)

    def patch(self, request):
        s = AccountSerializer(request.user, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(AccountSerializer(request.user).data)


class PasswordChangeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        s = PasswordChangeSerializer(data=request.data, context={"request": request})
        s.is_valid(raise_exception=True)
        request.user.set_password(s.validated_data["new_password"])
        request.user.save()
        return Response({**tokens_for(request.user)})


class MyOrdersView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderSerializer

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items__product")


class MyOrderDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = OrderSerializer
    lookup_field = "number"

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items__product")
