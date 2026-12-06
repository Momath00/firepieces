"""Charge les provinces, villes et quartiers en base (idempotent).

    python manage.py import_locations            # fichier fourni avec le projet
"""
import gzip
import json
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.locations.models import City, Neighborhood, Province
from apps.locations.provinces import PROVINCES

DEFAULT_FILE = Path(__file__).resolve().parents[2] / "data" / "canada.json.gz"


class Command(BaseCommand):
    help = "Importe les zones desservies (provinces, villes, quartiers)."

    def add_arguments(self, parser):
        parser.add_argument("--file", default=str(DEFAULT_FILE))
        parser.add_argument("--if-empty", action="store_true", help="Ne rien faire si des villes existent déjà")

    @transaction.atomic
    def handle(self, file, if_empty, **opts):
        if if_empty and City.objects.exists():
            self.stdout.write("Zones déjà importées — rien à faire.")
            return
        for code, name_fr, name_en, slug_fr, slug_en, dmin, dmax in PROVINCES.values():
            Province.objects.get_or_create(
                code=code,
                defaults=dict(name_fr=name_fr, name_en=name_en, slug_fr=slug_fr, slug_en=slug_en, delivery_min=dmin, delivery_max=dmax),
            )
        provinces = {p.code: p for p in Province.objects.all()}

        with gzip.open(file, "rt", encoding="utf-8") as f:
            data = json.load(f)

        City.objects.bulk_create(
            [City(geonameid=i, province=provinces[p], name=n, slug=s, population=pop, latitude=lat, longitude=lng)
             for i, p, n, s, pop, lat, lng in data["cities"]],
            update_conflicts=True, unique_fields=["geonameid"],
            update_fields=["province", "name", "slug", "population", "latitude", "longitude"], batch_size=1000,
        )
        city_ids = dict(City.objects.values_list("geonameid", "id"))
        hoods, used = [], set()
        for i, c, n, pop, lat, lng, slug in data["neighborhoods"]:
            if c not in city_ids:
                continue
            if (c, slug) in used:  # deux secteurs homonymes dans une même ville
                slug = f"{slug}-{i}"
            used.add((c, slug))
            hoods.append(Neighborhood(geonameid=i, city_id=city_ids[c], name=n, slug=slug, population=pop, latitude=lat, longitude=lng))
        Neighborhood.objects.bulk_create(
            hoods, update_conflicts=True, unique_fields=["geonameid"],
            update_fields=["city", "name", "slug", "population", "latitude", "longitude"], batch_size=1000,
        )
        self.stdout.write(self.style.SUCCESS(
            f"{len(provinces)} provinces, {City.objects.count()} villes, {Neighborhood.objects.count()} quartiers."
        ))
