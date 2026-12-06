from django.urls import path

from .views import PaymentStatusView, PayOrderView, stripe_webhook

urlpatterns = [
    path("payments/webhook/", stripe_webhook, name="stripe_webhook"),
    path("auth/orders/<str:number>/pay/", PayOrderView.as_view(), name="order_pay"),
    path("auth/orders/<str:number>/payment/", PaymentStatusView.as_view(), name="order_payment_status"),
]
