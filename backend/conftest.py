"""Fixtures partagées par les tests backend. Stripe est entièrement simulé (aucun appel réseau)."""
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import CustomerProfile
from apps.catalog.models import Brand, Category, Product

User = get_user_model()


@pytest.fixture(autouse=True)
def _test_settings(settings):
    settings.ALLOWED_HOSTS = ["*"]
    settings.STRIPE_SECRET_KEY = "sk_test_dummy"
    settings.STRIPE_PUBLISHABLE_KEY = "pk_test_dummy"
    settings.STRIPE_WEBHOOK_SECRET = "whsec_dummy"
    settings.STRIPE_API_BASE = ""
    cache.clear()  # remet les limites de débit (throttling) à zéro
    yield
    cache.clear()


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def category(db):
    return Category.objects.create(name="Filtres", name_en="Filters")


@pytest.fixture
def brand(db):
    return Brand.objects.create(name="Ansul")


@pytest.fixture
def make_product(category, brand):
    counter = {"n": 0}

    def make(**kw):
        counter["n"] += 1
        defaults = dict(
            name=f"Filtre {counter['n']}", name_en=f"Filter {counter['n']}", sku=f"SKU-{counter['n']}",
            category=category, brand=brand, price=Decimal("100.00"), stock=10,
        )
        defaults.update(kw)
        return Product.objects.create(**defaults)

    return make


@pytest.fixture
def product(make_product):
    return make_product()


@pytest.fixture
def make_user(db):
    def make(email="client@exemple.ca", password="Feu-2026-ok", verified=True, **kw):
        user = User.objects.create_user(username=email, email=email, password=password, first_name="Léa", last_name="Roy", **kw)
        CustomerProfile.objects.create(user=user, email_verified_at=timezone.now() if verified else None)
        return user

    return make


@pytest.fixture
def customer(make_user):
    return make_user()


@pytest.fixture
def customer_api(api, customer):
    api.force_authenticate(customer)
    return api


@pytest.fixture
def admin_api(db):
    admin = User.objects.create_superuser("admin", "admin@firepieces.ca", "admin12345")
    client = APIClient()
    client.force_authenticate(admin)
    return client


def stripe_obj(values: dict):
    """Vrai objet stripe-python (pas un dict, comme en production)."""
    import stripe

    return stripe.StripeObject.construct_from(values, "sk_test_fake")


def fake_intent(**kw):
    data = dict(
        id="pi_test_123", status="requires_payment_method", amount=0, currency="cad",
        client_secret="pi_test_123_secret_abc", metadata={}, latest_charge=None, last_payment_error=None,
    )
    data.update(kw)
    data["metadata"] = stripe_obj(data["metadata"])
    return SimpleNamespace(**data)


@pytest.fixture
def stripe_mock(monkeypatch):
    """Remplace le client Stripe : les PaymentIntents créés sont gardés en mémoire."""
    from apps.payments import stripe_service

    intents: dict[str, SimpleNamespace] = {}
    client = MagicMock()

    def create(params, options=None):
        intent = fake_intent(
            id=f"pi_test_{len(intents) + 1}", amount=params["amount"], currency=params["currency"],
            metadata=params["metadata"], client_secret=f"pi_test_{len(intents) + 1}_secret",
        )
        intent.params = params
        intents[intent.id] = intent
        return intent

    client.v1.payment_intents.create.side_effect = create
    client.v1.payment_intents.retrieve.side_effect = lambda intent_id, params=None: intents[intent_id]

    def cancel(intent_id, *a, **k):
        intents[intent_id].status = "canceled"
        return intents[intent_id]

    client.v1.payment_intents.cancel.side_effect = cancel
    monkeypatch.setattr(stripe_service, "client", lambda: client)
    client.intents = intents

    def succeed(intent_id, brand="visa", last4="4242"):
        intent = intents[intent_id]
        intent.status = "succeeded"
        intent.latest_charge = SimpleNamespace(payment_method_details=SimpleNamespace(card=SimpleNamespace(brand=brand, last4=last4)))
        return intent

    client.succeed = succeed
    return client


CHECKOUT = {
    "first_name": "Léa", "last_name": "Roy", "email": "client@exemple.ca", "phone": "514-555-0101",
    "address": "100 rue Sainte-Catherine", "city": "Montréal", "province": "QC", "postal_code": "H2X 1Z4",
}


@pytest.fixture
def checkout_body(product):
    return {**CHECKOUT, "items": [{"product_id": product.pk, "quantity": 2}]}
