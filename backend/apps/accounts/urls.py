from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import (
    MeView, MyOrderDetailView, MyOrdersView, PasswordChangeView, RegisterView, ResendCodeView, VerifyEmailView,
)

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("me/", MeView.as_view(), name="me"),
    path("verify-email/", VerifyEmailView.as_view(), name="verify_email"),
    path("verify-email/resend/", ResendCodeView.as_view(), name="verify_email_resend"),
    path("password/", PasswordChangeView.as_view(), name="password_change"),
    path("orders/", MyOrdersView.as_view(), name="my_orders"),
    path("orders/<str:number>/", MyOrderDetailView.as_view(), name="my_order"),
]
