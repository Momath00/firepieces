from django.urls import path
from .views import (
    LoginView, LogoutView, RefreshView, MeView, MyOrderDetailView, MyOrdersView, PasswordChangeView, RegisterView, ResendCodeView, VerifyEmailView,
)

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("token/", LoginView.as_view(), name="token_obtain_pair"),
    path("token/refresh/", RefreshView.as_view(), name="token_refresh"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", MeView.as_view(), name="me"),
    path("verify-email/", VerifyEmailView.as_view(), name="verify_email"),
    path("verify-email/resend/", ResendCodeView.as_view(), name="verify_email_resend"),
    path("password/", PasswordChangeView.as_view(), name="password_change"),
    path("orders/", MyOrdersView.as_view(), name="my_orders"),
    path("orders/<str:number>/", MyOrderDetailView.as_view(), name="my_order"),
]
