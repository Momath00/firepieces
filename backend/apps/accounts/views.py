import logging

from django.conf import settings
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from config.throttling import (
    IPThrottle, LoginAccountThrottle, LoginBurstThrottle, LoginIPThrottle, RefreshThrottle, UserThrottle,
)

from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer

from . import verification
from .serializers import AccountSerializer, PasswordChangeSerializer, RegisterSerializer, tokens_for


logger = logging.getLogger(__name__)


class RegisterThrottle(IPThrottle):
    scope = "register"
    rate = "10/hour"


class VerifyThrottle(UserThrottle):
    scope = "verify"
    rate = "30/hour"


class LoginView(TokenObtainPairView):
    """Connexion (JWT) limitée par IP et par compte visé : protège contre la force brute."""

    throttle_classes = [LoginBurstThrottle, LoginIPThrottle, LoginAccountThrottle]

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 401:
            logger.warning("Échec de connexion pour %r", str(request.data.get("username", ""))[:254])
        return response


class RefreshView(TokenRefreshView):
    throttle_classes = [RefreshThrottle]


class LogoutView(APIView):
    """Déconnexion : le jeton de rafraîchissement est révoqué (inutilisable même s'il a été volé)."""

    permission_classes = [AllowAny]
    throttle_classes = [RefreshThrottle]

    def post(self, request):
        try:
            RefreshToken(str(request.data.get("refresh", ""))).blacklist()
        except TokenError:
            pass  # déjà expiré ou révoqué : la déconnexion réussit quand même
        return Response(status=status.HTTP_205_RESET_CONTENT)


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
