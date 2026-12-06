from django.urls import path

from .views import CheckoutView, QuoteView

urlpatterns = [
    path("orders/", CheckoutView.as_view(), name="checkout"),
    path("orders/quote/", QuoteView.as_view(), name="quote"),
]
