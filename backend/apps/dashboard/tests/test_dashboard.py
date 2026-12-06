import io

import pytest
from PIL import Image

from apps.orders.models import Order

pytestmark = pytest.mark.django_db


def png(size=(20, 20)) -> io.BytesIO:
    buf = io.BytesIO()
    Image.new("RGB", size, "red").save(buf, "PNG")
    buf.seek(0)
    buf.name = "face.png"
    return buf


def test_admin_api_is_staff_only(customer):
    from rest_framework.test import APIClient

    assert APIClient().get("/api/admin/stats/").status_code == 401
    client = APIClient()
    client.force_authenticate(customer)
    assert client.get("/api/admin/stats/").status_code == 403


def test_stats_ignore_unpaid_orders(admin_api, customer):
    Order.objects.create(user=customer, first_name="a", last_name="b", email="x@x.ca", address="a", city="b", postal_code="c", total=100, status=Order.Status.PAID)
    Order.objects.create(user=customer, first_name="a", last_name="b", email="x@x.ca", address="a", city="b", postal_code="c", total=999, status=Order.Status.PENDING)
    r = admin_api.get("/api/admin/stats/")
    assert r.status_code == 200
    assert float(r.data["revenue"]) == 100.0


def test_customers_list_with_totals(admin_api, customer):
    Order.objects.create(user=customer, first_name="a", last_name="b", email="x@x.ca", address="a", city="b", postal_code="c", total=150, status=Order.Status.PAID)
    Order.objects.create(user=customer, first_name="a", last_name="b", email="x@x.ca", address="a", city="b", postal_code="c", total=500, status=Order.Status.PENDING)
    r = admin_api.get("/api/admin/customers/")
    row = r.data["results"][0]
    assert row["email"] == customer.email and row["orders_count"] == 1 and float(row["total_spent"]) == 150


class TestProductImages:
    def test_upload_reorder_label_delete(self, admin_api, product):
        base = f"/api/admin/products/{product.pk}/images/"
        ids = [admin_api.post(base, {"image": png()}, format="multipart").data[0]["id"] for _ in range(3)]
        r = admin_api.post(base + "reorder/", {"order": ids[::-1]}, format="json")
        assert [i["id"] for i in r.data] == ids[::-1]
        r = admin_api.patch(f"{base}{ids[0]}/", {"alt": "Dessous (face inférieure)"}, format="json")
        assert r.data["alt"] == "Dessous (face inférieure)"
        assert admin_api.delete(f"{base}{ids[0]}/").status_code == 204
        assert product.images.count() == 2

    def test_rejects_non_image(self, admin_api, product):
        fake = io.BytesIO(b"pas une image")
        fake.name = "x.png"
        r = admin_api.post(f"/api/admin/products/{product.pk}/images/", {"image": fake}, format="multipart")
        assert r.status_code == 400
