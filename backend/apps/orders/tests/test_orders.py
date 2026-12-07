from decimal import Decimal

import pytest

from apps.orders.models import Order
from apps.orders.services import compute_totals

pytestmark = pytest.mark.django_db


class TestTotals:
    def test_quebec_taxes_and_shipping(self):
        t = compute_totals(Decimal("100.00"), "QC")
        assert t["shipping"] == Decimal("25.00")
        assert t["tax_tps"] == Decimal("6.25")  # 5 % de 125
        assert t["tax_tvq"] == Decimal("12.47")  # 9,975 % de 125 (arrondi)
        assert t["total"] == Decimal("143.72")

    def test_free_shipping_from_threshold(self):
        assert compute_totals(Decimal("500.00"), "QC")["shipping"] == Decimal("0.00")

    def test_no_tvq_outside_quebec(self):
        t = compute_totals(Decimal("100.00"), "ON")
        assert t["tax_tvq"] == Decimal("0.00")
        assert t["total"] == Decimal("131.25")


def test_quote_endpoint_uses_server_prices(api, product):
    r = api.post("/api/orders/quote/", {"items": [{"product_id": product.pk, "quantity": 3}], "province": "QC"}, format="json")
    assert r.status_code == 200
    assert Decimal(r.data["subtotal"]) == Decimal("300.00")


class TestCheckout:
    def test_requires_an_account(self, api, checkout_body):
        assert api.post("/api/orders/", checkout_body, format="json").status_code == 401

    def test_requires_verified_email(self, api, make_user, checkout_body, stripe_mock):
        api.force_authenticate(make_user(verified=False))
        r = api.post("/api/orders/", checkout_body, format="json")
        assert r.status_code == 403 and r.data["detail"] == "email_not_verified"
        assert not Order.objects.exists()

    def test_creates_pending_order_and_card_only_intent(self, customer_api, customer, product, checkout_body, stripe_mock):
        r = customer_api.post("/api/orders/", checkout_body, format="json")
        assert r.status_code == 201, r.data
        order = Order.objects.get(number=r.data["order"]["number"])
        assert order.user == customer and order.status == Order.Status.PENDING and order.paid_at is None
        assert order.total == Decimal("258.69")  # 200 + 25 livraison + TPS 11,25 + TVQ 22,44
        # Stock réservé
        product.refresh_from_db()
        assert product.stock == 8
        # PaymentIntent : carte uniquement, montant en cents, lié à la commande
        params = stripe_mock.v1.payment_intents.create.call_args.kwargs["params"]
        assert params["allowed_payment_method_types"] == ["card"]
        assert params["amount"] == 25869 and params["currency"] == "cad"
        assert params["metadata"]["order_number"] == order.number
        assert r.data["payment"]["client_secret"] and r.data["payment"]["publishable_key"] == "pk_test_dummy"

    def test_client_cannot_set_prices(self, customer_api, checkout_body, stripe_mock):
        checkout_body["items"][0]["price"] = "0.01"
        checkout_body["total"] = "0.01"
        r = customer_api.post("/api/orders/", checkout_body, format="json")
        assert Decimal(r.data["order"]["subtotal"]) == Decimal("200.00")

    def test_rejects_insufficient_stock(self, customer_api, product, checkout_body, stripe_mock):
        checkout_body["items"][0]["quantity"] = 11
        r = customer_api.post("/api/orders/", checkout_body, format="json")
        assert r.status_code == 400 and "items" in r.data
        product.refresh_from_db()
        assert product.stock == 10

    def test_rejects_empty_cart(self, customer_api, checkout_body, stripe_mock):
        checkout_body["items"] = []
        assert customer_api.post("/api/orders/", checkout_body, format="json").status_code == 400

    def test_merges_duplicate_lines(self, customer_api, product, checkout_body, stripe_mock):
        checkout_body["items"] = [{"product_id": product.pk, "quantity": 1}, {"product_id": product.pk, "quantity": 2}]
        r = customer_api.post("/api/orders/", checkout_body, format="json")
        assert [i["quantity"] for i in r.data["order"]["items"]] == [3]

    def test_new_attempt_cancels_previous_unpaid_order(self, customer_api, product, checkout_body, stripe_mock):
        first = customer_api.post("/api/orders/", checkout_body, format="json").data["order"]["number"]
        customer_api.post("/api/orders/", checkout_body, format="json")
        assert Order.objects.get(number=first).status == Order.Status.CANCELLED
        product.refresh_from_db()
        assert product.stock == 8  # 2 libérés puis 2 réservés
        stripe_mock.v1.payment_intents.cancel.assert_called_once()

    def test_new_attempt_keeps_previous_order_paid_at_stripe(self, customer_api, product, checkout_body, stripe_mock):
        """Payée chez Stripe mais webhook pas encore reçu : ne jamais l'annuler."""
        r = customer_api.post("/api/orders/", checkout_body, format="json").data
        stripe_mock.succeed(Order.objects.get(number=r["order"]["number"]).payment_intent_id)
        customer_api.post("/api/orders/", checkout_body, format="json")
        first = Order.objects.get(number=r["order"]["number"])
        assert first.status == Order.Status.PAID and first.paid_at and first.card_last4 == "4242"
        stripe_mock.v1.payment_intents.cancel.assert_not_called()
        product.refresh_from_db()
        assert product.stock == 6  # les deux commandes gardent leur stock

    def test_new_attempt_keeps_previous_order_if_stripe_unreachable(self, customer_api, product, checkout_body, stripe_mock):
        import stripe

        first = customer_api.post("/api/orders/", checkout_body, format="json").data["order"]["number"]
        stripe_mock.v1.payment_intents.retrieve.side_effect = stripe.APIConnectionError("réseau")
        customer_api.post("/api/orders/", checkout_body, format="json")
        assert Order.objects.get(number=first).status == Order.Status.PENDING
        stripe_mock.v1.payment_intents.cancel.assert_not_called()

    def test_stripe_failure_rolls_back_order_and_stock(self, customer_api, product, checkout_body, stripe_mock):
        import stripe

        stripe_mock.v1.payment_intents.create.side_effect = stripe.APIConnectionError("down")
        r = customer_api.post("/api/orders/", checkout_body, format="json")
        assert r.status_code == 502
        assert not Order.objects.exists()
        product.refresh_from_db()
        assert product.stock == 10

    def test_payment_not_configured(self, customer_api, checkout_body, settings):
        settings.STRIPE_SECRET_KEY = ""
        r = customer_api.post("/api/orders/", checkout_body, format="json")
        assert r.status_code == 503 and r.data["detail"] == "payment_not_configured"


class TestStatus:
    def test_cancel_restores_stock_and_cannot_reactivate(self, customer_api, product, checkout_body, stripe_mock):
        number = customer_api.post("/api/orders/", checkout_body, format="json").data["order"]["number"]
        order = Order.objects.get(number=number)
        order.set_status(Order.Status.CANCELLED)
        product.refresh_from_db()
        assert product.stock == 10
        with pytest.raises(ValueError):
            order.set_status(Order.Status.PAID)
