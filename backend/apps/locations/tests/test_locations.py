import pytest
from django.core.cache import cache
from django.core.management import call_command

from apps.locations.models import City, Neighborhood, Province, distance_km

pytestmark = pytest.mark.django_db


@pytest.fixture
def geo():
    qc = Province.objects.create(code="QC", name_fr="Québec", name_en="Quebec", slug_fr="quebec", slug_en="quebec", delivery_min=1, delivery_max=2)
    bc = Province.objects.create(code="BC", name_fr="Colombie-Britannique", name_en="British Columbia",
                                 slug_fr="colombie-britannique", slug_en="british-columbia", delivery_min=5, delivery_max=7)
    mtl = City.objects.create(geonameid=1, province=qc, name="Montréal", slug="montreal", population=1_762_949, latitude=45.50884, longitude=-73.58781)
    City.objects.create(geonameid=2, province=qc, name="Laval", slug="laval", population=420_000, latitude=45.56995, longitude=-73.692)
    City.objects.create(geonameid=3, province=qc, name="Longueuil", slug="longueuil", population=230_000, latitude=45.53121, longitude=-73.51806)
    City.objects.create(geonameid=4, province=qc, name="Village fermé", slug="village-ferme", population=50, latitude=45.6, longitude=-73.6, is_active=False)
    City.objects.create(geonameid=5, province=bc, name="Vancouver", slug="vancouver", population=662_248, latitude=49.24966, longitude=-123.11934)
    Neighborhood.objects.create(geonameid=10, city=mtl, name="Le Plateau-Mont-Royal", slug="le-plateau-mont-royal", latitude=45.5225, longitude=-73.5797)
    Neighborhood.objects.create(geonameid=11, city=mtl, name="Rosemont-La Petite-Patrie", slug="rosemont-la-petite-patrie", latitude=45.5446, longitude=-73.5928)
    Neighborhood.objects.create(geonameid=12, city=mtl, name="Verdun", slug="verdun", latitude=45.4544, longitude=-73.5698)
    Neighborhood.objects.create(geonameid=13, city=mtl, name="Fermé", slug="ferme", is_active=False)
    cache.clear()
    return mtl


def test_distance_haversine():
    assert distance_km(45.50884, -73.58781, 45.50884, -73.58781) == 0
    assert 3600 < distance_km(45.50884, -73.58781, 49.24966, -123.11934) < 3750  # Montréal → Vancouver


def test_province_list_counts_only_active_cities(api, geo):
    data = {p["code"]: p for p in api.get("/api/locations/").data}
    assert data["QC"]["city_count"] == 3
    assert data["QC"]["top_cities"][0]["name"] == "Montréal"


@pytest.mark.parametrize("key", ["quebec", "QC", "qc"])
def test_province_lookup_by_slug_or_code(api, geo, key):
    r = api.get(f"/api/locations/{key}/")
    assert r.status_code == 200
    assert [c["name"] for c in r.data["cities"]] == ["Laval", "Longueuil", "Montréal"]  # ordre alphabétique


def test_english_province_slug(api, geo):
    assert api.get("/api/locations/british-columbia/vancouver/").status_code == 200
    assert api.get("/api/locations/colombie-britannique/vancouver/").status_code == 200


def test_city_page_data(api, geo):
    d = api.get("/api/locations/quebec/montreal/").data
    assert d["distance_km"] == 0 and d["origin"] == "Montréal"
    assert [n["slug"] for n in d["neighborhoods"]] == ["le-plateau-mont-royal", "rosemont-la-petite-patrie", "verdun"]
    assert d["province"]["delivery_min"] == 1 and d["rank_in_province"] == 1
    names = [n["name"] for n in d["nearby"]]
    assert names[:2] == ["Longueuil", "Laval"]  # triées par distance
    assert "Village fermé" not in names and "Montréal" not in names
    assert d["nearby"][0]["province_slug_en"] == "quebec"


def test_inactive_or_unknown_city_is_404(api, geo):
    assert api.get("/api/locations/quebec/village-ferme/").status_code == 404
    assert api.get("/api/locations/quebec/vancouver/").status_code == 404  # mauvaise province
    assert api.get("/api/locations/xx/montreal/").status_code == 404


def test_sitemap_lists_active_cities_and_neighborhoods(api, geo):
    d = api.get("/api/locations/sitemap/").data
    assert len(d["cities"]) == 4
    assert ["colombie-britannique", "british-columbia", "vancouver", 662248] in d["cities"]
    assert sorted(h[3] for h in d["neighborhoods"]) == ["le-plateau-mont-royal", "rosemont-la-petite-patrie", "verdun"]


def test_neighborhood_page_data(api, geo):
    r = api.get("/api/locations/quebec/montreal/le-plateau-mont-royal/")
    assert r.status_code == 200
    d = r.data
    assert d["city"]["name"] == "Montréal" and d["city"]["neighborhood_count"] == 3
    assert [n["name"] for n in d["nearby"]] == ["Rosemont-La Petite-Patrie", "Verdun"]  # par distance
    assert d["province"]["code"] == "QC" and d["distance_km"] < 5


def test_neighborhood_must_belong_to_city(api, geo):
    assert api.get("/api/locations/quebec/laval/le-plateau-mont-royal/").status_code == 404
    assert api.get("/api/locations/quebec/montreal/ferme/").status_code == 404


def test_bundled_canada_data_imports(api):
    call_command("import_locations")
    assert Province.objects.count() == 13
    assert City.objects.count() > 2500
    mtl = City.objects.get(province__code="QC", slug="montreal")
    hoods = set(mtl.neighborhoods.values_list("name", flat=True))
    assert {"Le Plateau-Mont-Royal", "Villeray", "Saint-Michel"} <= hoods
    assert not any(h.startswith("Ct ") for h in hoods)  # pas de codes de recensement
    assert not City.objects.filter(province__code="QC", slug="saint-michel", population__gt=50000).exists()
    # idempotent : un second import ne duplique rien
    before = (City.objects.count(), Neighborhood.objects.count())
    call_command("import_locations")
    assert (City.objects.count(), Neighborhood.objects.count()) == before
    call_command("import_locations", if_empty=True)
