"""Provinces, villes et quartiers du Canada (source : GeoNames, CC-BY 4.0) pour les pages locales."""
import math

from django.db import models


class Province(models.Model):
    code = models.CharField(max_length=2, unique=True)  # QC, ON…
    name_fr = models.CharField(max_length=60)
    name_en = models.CharField(max_length=60)
    slug_fr = models.SlugField(unique=True)
    slug_en = models.SlugField(unique=True)
    # Délai de livraison estimé depuis l'entrepôt (jours ouvrables) — à ajuster dans l'admin
    delivery_min = models.PositiveSmallIntegerField(default=2)
    delivery_max = models.PositiveSmallIntegerField(default=5)

    class Meta:
        ordering = ["name_fr"]

    def __str__(self):
        return self.name_fr


class City(models.Model):
    geonameid = models.PositiveIntegerField(unique=True)
    province = models.ForeignKey(Province, related_name="cities", on_delete=models.CASCADE)
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140)
    population = models.PositiveIntegerField(default=0, db_index=True)
    latitude = models.FloatField()
    longitude = models.FloatField()
    is_active = models.BooleanField(default=True, help_text="Décocher pour retirer la page du site et du sitemap.")

    class Meta:
        ordering = ["-population", "name"]
        constraints = [models.UniqueConstraint(fields=["province", "slug"], name="unique_city_slug_per_province")]
        indexes = [models.Index(fields=["latitude", "longitude"])]
        verbose_name_plural = "cities"

    def __str__(self):
        return f"{self.name} ({self.province.code})"


class Neighborhood(models.Model):
    geonameid = models.PositiveIntegerField(unique=True)
    city = models.ForeignKey(City, related_name="neighborhoods", on_delete=models.CASCADE)
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140)
    population = models.PositiveIntegerField(default=0)
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        constraints = [models.UniqueConstraint(fields=["city", "slug"], name="unique_neighborhood_slug_per_city")]

    def __str__(self):
        return self.name


def distance_km(lat1, lon1, lat2, lon2) -> float:
    """Distance à vol d'oiseau (formule de haversine)."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))
