"""Protections de la plateforme : force brute, jetons révocables, anti « card testing », en-têtes, fichiers."""
import io
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from django.core.cache import caches
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from apps.orders.models import Order
from apps.payments import stripe_service as svc
from conftest import stripe_obj

PASSWORD = "Feu-2026-ok"


@pytest.fixture(autouse=True)
def fresh_throttles(db):
    caches["shared"].clear()
    yield
    caches["shared"].clear()


def login(client, username, password, ip="203.0.113.7"):
    return client.post("/api/auth/token/", {"username": username, "password": password}, format="json", REMOTE_ADDR=ip)


class TestLogin:
    def test_burst_of_wrong_passwords_is_blocked(self, make_user):
        make_user()
        client = APIClient()
        codes = [login(client, "client@exemple.ca", "mauvais").status_code for _ in range(6)]
        assert codes[:5] == [401] * 5 and codes[5] == 429
        # même le bon mot de passe est refusé tant que la limite court
        assert login(client, "client@exemple.ca", PASSWORD).status_code == 429

    def test_account_is_protected_across_many_ips(self, make_user):
        make_user()
        client = APIClient()
        codes = [login(client, "client@exemple.ca", "mauvais", ip=f"198.51.100.{i}").status_code for i in range(11)]
        assert codes[-1] == 429 and 429 not in codes[:10]
        # un autre compte depuis une autre IP n'est pas touché
        make_user(email="autre@exemple.ca")
        assert login(client, "autre@exemple.ca", PASSWORD, ip="192.0.2.1").status_code == 200

    def test_successful_login_still_works(self, make_user):
        make_user()
        r = login(APIClient(), "client@exemple.ca", PASSWORD)
        assert r.status_code == 200 and {"access", "refresh"} <= r.data.keys()


class TestTokens:
    def tokens(self, make_user):
        make_user()
        return login(APIClient(), "client@exemple.ca", PASSWORD).data

    def test_refresh_rotates_and_old_token_is_revoked(self, make_user):
        t = self.tokens(make_user)
        client = APIClient()
        r = client.post("/api/auth/token/refresh/", {"refresh": t["refresh"]}, format="json")
        assert r.status_code == 200 and r.data["refresh"] != t["refresh"]
        assert client.post("/api/auth/token/refresh/", {"refresh": t["refresh"]}, format="json").status_code == 401

    def test_logout_revokes_refresh_token(self, make_user):
        t = self.tokens(make_user)
        client = APIClient()
        assert client.post("/api/auth/logout/", {"refresh": t["refresh"]}, format="json").status_code == 205
        assert client.post("/api/auth/token/refresh/", {"refresh": t["refresh"]}, format="json").status_code == 401

    def test_logout_with_garbage_token_is_harmless(self, db):
        assert APIClient().post("/api/auth/logout/", {"refresh": "abc"}, format="json").status_code == 205


class TestCardTesting:
    def failed(self, intent):
        intent.last_payment_error = SimpleNamespace(message="Your card was declined.")
        event = SimpleNamespace(type="payment_intent.payment_failed", data=SimpleNamespace(object=intent))
        with patch.object(svc, "construct_event", return_value=event):
            return APIClient().post("/api/payments/webhook/", data=b"{}", content_type="application/json", HTTP_STRIPE_SIGNATURE="t=1,v1=x")

    def test_order_cancelled_after_too_many_declines(self, customer_api, checkout_body, stripe_mock, product, settings):
        number = customer_api.post("/api/orders/", checkout_body, format="json").data["order"]["number"]
        order = Order.objects.get(number=number)
        intent = stripe_mock.intents[order.payment_intent_id]
        for _ in range(settings.PAYMENT_MAX_FAILURES_PER_ORDER - 1):
            self.failed(intent)
        order.refresh_from_db()
        assert order.status == Order.Status.PENDING and order.payment_failures == 4
        self.failed(intent)
        order.refresh_from_db()
        assert order.status == Order.Status.CANCELLED
        product.refresh_from_db()
        assert product.stock == 10  # stock libéré

    def test_customer_blocked_after_daily_limit(self, customer, customer_api, checkout_body, stripe_mock, settings):
        number = customer_api.post("/api/orders/", checkout_body, format="json").data["order"]["number"]
        Order.objects.filter(number=number).update(payment_failures=settings.PAYMENT_MAX_FAILURES_PER_DAY)
        r = customer_api.post("/api/orders/", checkout_body, format="json")
        assert r.status_code == 429 and r.data["detail"] == "too_many_failed_payments"
        assert customer_api.post(f"/api/auth/orders/{number}/pay/").status_code == 429


class TestHttpHardening:
    def test_security_headers(self, client):
        r = client.get("/api/health/")
        assert r.status_code == 200
        assert r["X-Content-Type-Options"] == "nosniff"
        assert r["X-Frame-Options"] == "DENY"
        assert r["Referrer-Policy"] == "strict-origin-when-cross-origin"

    def test_uploaded_image_gets_safe_random_name(self, admin_api, product):
        buf = io.BytesIO()
        Image.new("RGB", (4, 4), "red").save(buf, "PNG")
        evil = SimpleUploadedFile("piege.html", buf.getvalue(), content_type="text/html")
        r = admin_api.post(f"/api/admin/products/{product.pk}/images/", {"image": evil}, format="multipart")
        assert r.status_code == 201
        name = product.images.get().image.name
        assert name.endswith(".png") and "piege" not in name and ".html" not in name


def test_production_refuses_weak_secret_key(monkeypatch):
    import importlib

    import config.settings as s

    monkeypatch.setenv("DJANGO_DEBUG", "0")
    monkeypatch.setenv("DJANGO_SECRET_KEY", "change-me")
    with pytest.raises(RuntimeError):
        importlib.reload(s)
    monkeypatch.setenv("DJANGO_DEBUG", "1")
    importlib.reload(s)  # restaure la configuration de test


class TestPaymentBinding:
    """Un paiement Stripe ne peut valider que la commande pour laquelle il a été créé."""

    def order(self, customer_api, checkout_body):
        number = customer_api.post("/api/orders/", checkout_body, format="json").data["order"]["number"]
        return Order.objects.get(number=number)

    def test_intent_from_homonym_order_is_rejected(self, customer_api, checkout_body, stripe_mock):
        order = self.order(customer_api, checkout_body)
        intent = stripe_mock.succeed(order.payment_intent_id)
        intent.metadata = stripe_obj({"order_number": order.number, "order_ref": "autre-base"})
        assert svc.sync_order_from_intent(order, intent) is False
        order.refresh_from_db()
        assert order.paid_at is None

    def test_other_intent_id_is_rejected(self, customer_api, checkout_body, stripe_mock):
        order = self.order(customer_api, checkout_body)
        intent = stripe_mock.succeed(order.payment_intent_id)
        intent.id = "pi_un_autre"
        assert svc.sync_order_from_intent(order, intent) is False

    def test_idempotency_key_never_reused(self, customer_api, checkout_body, stripe_mock):
        order = self.order(customer_api, checkout_body)
        svc.create_intent(order)
        keys = [c.kwargs["options"]["idempotency_key"] for c in stripe_mock.v1.payment_intents.create.call_args_list]
        assert len(keys) == 2 and len(set(keys)) == 2
        assert stripe_mock.v1.payment_intents.create.call_args.kwargs["params"]["metadata"]["order_ref"] == str(order.payment_ref)


def test_client_ip_header_is_used_when_configured(settings, make_user):
    """Derrière Railway, chaque requête arrive par un proxy différent : seule l'IP client compte."""
    settings.CLIENT_IP_HEADER = "HTTP_X_REAL_IP"
    make_user()
    client = APIClient()

    def attempt(proxy, real_ip):
        return client.post("/api/auth/token/", {"username": "client@exemple.ca", "password": "mauvais"},
                           format="json", REMOTE_ADDR=proxy, HTTP_X_REAL_IP=real_ip).status_code

    codes = [attempt(f"10.0.0.{i}", "203.0.113.50") for i in range(6)]
    assert codes[:5] == [401] * 5 and codes[5] == 429
    assert attempt("10.0.0.99", "198.51.100.1") == 401  # un autre client n'est pas bloqué par IP
