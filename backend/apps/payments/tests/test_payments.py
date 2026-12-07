import json
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import patch

import pytest
import stripe
from django.core.management import call_command
from django.utils import timezone

from apps.orders.models import Order
from apps.payments import stripe_service as svc
from conftest import stripe_obj

pytestmark = pytest.mark.django_db


@pytest.fixture
def pending(customer_api, checkout_body, stripe_mock):
    number = customer_api.post("/api/orders/", checkout_body, format="json").data["order"]["number"]
    return Order.objects.get(number=number)


def test_to_cents_rounds_correctly():
    from decimal import Decimal

    assert svc.to_cents(Decimal("258.69")) == 25869
    assert svc.to_cents(Decimal("0.10")) == 10


class TestSync:
    def test_marks_order_paid_with_card_details(self, pending, stripe_mock):
        intent = stripe_mock.succeed(pending.payment_intent_id, brand="mastercard", last4="4444")
        assert svc.sync_order_from_intent(pending, intent) is True
        pending.refresh_from_db()
        assert pending.status == Order.Status.PAID and pending.paid_at
        assert (pending.card_brand, pending.card_last4) == ("mastercard", "4444")

    def test_ignores_unsuccessful_intent(self, pending, stripe_mock):
        intent = stripe_mock.intents[pending.payment_intent_id]
        assert svc.sync_order_from_intent(pending, intent) is False
        pending.refresh_from_db()
        assert pending.paid_at is None

    @pytest.mark.parametrize("field,value", [("amount", 1), ("currency", "usd"), ("metadata", {"order_number": "CMD-999999"})])
    def test_rejects_mismatched_intent(self, pending, stripe_mock, field, value):
        intent = stripe_mock.succeed(pending.payment_intent_id)
        setattr(intent, field, stripe_obj(value) if field == "metadata" else value)
        assert svc.sync_order_from_intent(pending, intent) is False
        pending.refresh_from_db()
        assert pending.paid_at is None

    def test_is_idempotent(self, pending, stripe_mock):
        intent = stripe_mock.succeed(pending.payment_intent_id)
        svc.sync_order_from_intent(pending, intent)
        first = Order.objects.get(pk=pending.pk).paid_at
        svc.sync_order_from_intent(pending, intent)
        assert Order.objects.get(pk=pending.pk).paid_at == first


class TestPayEndpoints:
    def test_resume_payment_reuses_intent(self, customer_api, pending, stripe_mock):
        r = customer_api.post(f"/api/auth/orders/{pending.number}/pay/")
        assert r.status_code == 200 and r.data["payment"]["client_secret"] == f"{pending.payment_intent_id}_secret"
        assert stripe_mock.v1.payment_intents.create.call_count == 1

    def test_resume_creates_new_intent_if_cancelled(self, customer_api, pending, stripe_mock):
        stripe_mock.intents[pending.payment_intent_id].status = "canceled"
        r = customer_api.post(f"/api/auth/orders/{pending.number}/pay/")
        assert r.status_code == 200
        assert stripe_mock.v1.payment_intents.create.call_count == 2

    def test_cannot_pay_twice(self, customer_api, pending, stripe_mock):
        stripe_mock.succeed(pending.payment_intent_id)
        r = customer_api.post(f"/api/auth/orders/{pending.number}/pay/")
        assert r.status_code == 409 and r.data["detail"] == "already_paid"

    def test_cannot_pay_cancelled_order(self, customer_api, pending, stripe_mock):
        pending.set_status(Order.Status.CANCELLED)
        assert customer_api.post(f"/api/auth/orders/{pending.number}/pay/").data["detail"] == "not_payable"

    def test_status_endpoint_syncs_with_stripe(self, customer_api, pending, stripe_mock):
        assert customer_api.get(f"/api/auth/orders/{pending.number}/payment/").data["paid_at"] is None
        stripe_mock.succeed(pending.payment_intent_id)
        r = customer_api.get(f"/api/auth/orders/{pending.number}/payment/")
        assert r.data["status"] == "paid" and r.data["card_last4"] == "4242"


class TestWebhook:
    def post(self, api, event):
        with patch.object(svc, "construct_event", return_value=event):
            return api.post("/api/payments/webhook/", data=b"{}", content_type="application/json", HTTP_STRIPE_SIGNATURE="t=1,v1=x")

    def event(self, type_, intent):
        return SimpleNamespace(type=type_, data=SimpleNamespace(object=intent))

    def test_rejects_bad_signature(self, api):
        r = api.post("/api/payments/webhook/", data=json.dumps({"type": "x"}), content_type="application/json", HTTP_STRIPE_SIGNATURE="bad")
        assert r.status_code == 400

    def test_payment_succeeded(self, api, pending, stripe_mock):
        intent = stripe_mock.succeed(pending.payment_intent_id)
        assert self.post(api, self.event("payment_intent.succeeded", intent)).status_code == 200
        pending.refresh_from_db()
        assert pending.status == Order.Status.PAID and pending.card_last4 == "4242"

    def test_payment_failed_records_error(self, api, pending, stripe_mock):
        intent = stripe_mock.intents[pending.payment_intent_id]
        intent.last_payment_error = SimpleNamespace(message="Your card was declined.")
        self.post(api, self.event("payment_intent.payment_failed", intent))
        pending.refresh_from_db()
        assert pending.payment_error == "Your card was declined." and pending.paid_at is None

    def test_unknown_intent_is_ignored(self, api, stripe_mock):
        intent = SimpleNamespace(id="pi_inconnu", metadata=stripe_obj({"order_number": "CMD-1"}), status="succeeded")
        assert self.post(api, self.event("payment_intent.succeeded", intent)).status_code == 200


class TestCleanup:
    def test_cancels_stale_unpaid_orders(self, pending, product, stripe_mock):
        Order.objects.filter(pk=pending.pk).update(created_at=timezone.now() - timedelta(hours=2))
        call_command("cancel_unpaid_orders")
        pending.refresh_from_db()
        product.refresh_from_db()
        assert pending.status == Order.Status.CANCELLED and product.stock == 10

    def test_keeps_orders_paid_without_webhook(self, pending, stripe_mock):
        Order.objects.filter(pk=pending.pk).update(created_at=timezone.now() - timedelta(hours=2))
        stripe_mock.succeed(pending.payment_intent_id)
        call_command("cancel_unpaid_orders")
        pending.refresh_from_db()
        assert pending.status == Order.Status.PAID

    def test_keeps_recent_orders(self, pending, stripe_mock):
        call_command("cancel_unpaid_orders")
        pending.refresh_from_db()
        assert pending.status == Order.Status.PENDING


class TestAdminRefund:
    def test_cancelling_paid_order_refunds(self, admin_api, pending, stripe_mock):
        svc.sync_order_from_intent(pending, stripe_mock.succeed(pending.payment_intent_id))
        r = admin_api.patch(f"/api/admin/orders/{pending.pk}/", {"status": "cancelled"}, format="json")
        assert r.status_code == 200
        stripe_mock.v1.refunds.create.assert_called_once()
        pending.refresh_from_db()
        assert pending.refunded_at and pending.status == Order.Status.CANCELLED

    def test_refund_failure_keeps_order(self, admin_api, pending, stripe_mock):
        svc.sync_order_from_intent(pending, stripe_mock.succeed(pending.payment_intent_id))
        stripe_mock.v1.refunds.create.side_effect = stripe.InvalidRequestError("already refunded", None)
        r = admin_api.patch(f"/api/admin/orders/{pending.pk}/", {"status": "cancelled"}, format="json")
        assert r.status_code == 502
        pending.refresh_from_db()
        assert pending.status == Order.Status.PAID and pending.refunded_at is None


class TestOrderNumberOf:
    def test_reads_stripe_object_metadata(self):
        assert svc.order_number_of(SimpleNamespace(metadata=stripe_obj({"order_number": "CMD-000001"}))) == "CMD-000001"

    def test_missing_metadata(self):
        assert svc.order_number_of(SimpleNamespace(metadata=stripe_obj({}))) is None
        assert svc.order_number_of(SimpleNamespace(metadata=None)) is None
