from decimal import Decimal

import pytest

from apps.catalog.models import Category, Product

pytestmark = pytest.mark.django_db


def test_slug_is_generated_and_unique(category, brand):
    a = Product.objects.create(name="Filtre à graisse", sku="A1", category=category, price=10)
    b = Product.objects.create(name="Filtre à graisse", sku="A2", category=category, price=10)
    assert a.slug == "filtre-a-graisse"
    assert b.slug != a.slug and b.slug.startswith("filtre-a-graisse")


def test_list_hides_inactive_products(api, make_product):
    make_product(name="Visible")
    make_product(name="Caché", is_active=False)
    names = [p["name"] for p in api.get("/api/products/").data["results"]]
    assert names == ["Visible"]


@pytest.mark.parametrize("lang,expected", [("fr", "Filtre 1"), ("en", "Filter 1")])
def test_translated_fields(api, product, lang, expected):
    r = api.get(f"/api/products/{product.slug}/?lang={lang}")
    assert r.status_code == 200
    assert r.data["name"] == expected


def test_english_falls_back_to_french_when_missing(api, make_product):
    p = make_product(name="Fusible 165°F", name_en="")
    assert api.get(f"/api/products/{p.slug}/?lang=en").data["name"] == "Fusible 165°F"


def test_filters_price_stock_and_search(api, make_product):
    make_product(name="Bon marché", price=Decimal("20"), stock=0)
    make_product(name="Cher", price=Decimal("900"), stock=5, sku="AN-551")
    get = lambda q: [p["name"] for p in api.get(f"/api/products/?{q}").data["results"]]
    assert get("min_price=100") == ["Cher"]
    assert get("in_stock=true") == ["Cher"]
    assert get("search=AN-551") == ["Cher"]


def test_category_filter_includes_children(api, category, make_product):
    child = Category.objects.create(name="Filtres déflecteurs", parent=category)
    make_product(name="Enfant", category=child)
    names = [p["name"] for p in api.get(f"/api/products/?category={category.slug}").data["results"]]
    assert "Enfant" in names


def test_catalog_is_read_only(api, product):
    assert api.post("/api/products/", {"name": "x"}).status_code == 405
    assert api.delete(f"/api/products/{product.slug}/").status_code == 405
