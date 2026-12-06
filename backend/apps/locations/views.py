from django.conf import settings
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import City, Neighborhood, Province, distance_km

CACHE = cache_page(60 * 60)


def province_data(p):
    return {"code": p.code, "name_fr": p.name_fr, "name_en": p.name_en, "slug_fr": p.slug_fr, "slug_en": p.slug_en,
            "delivery_min": p.delivery_min, "delivery_max": p.delivery_max}


def find_province(key: str):
    key = key.lower()
    return get_object_or_404(Province, Q(slug_fr=key) | Q(slug_en=key) | Q(code__iexact=key))


def city_brief(c, origin=None):
    data = {"name": c.name, "slug": c.slug, "population": c.population, "province": c.province.code if hasattr(c, "province") else None}
    if origin:
        data["distance_km"] = round(distance_km(origin.latitude, origin.longitude, c.latitude, c.longitude))
    return data


@method_decorator(CACHE, name="get")
class ProvinceListView(APIView):
    """Provinces et territoires, avec le nombre de villes desservies."""

    def get(self, request):
        provinces = Province.objects.annotate(
            city_count=Count("cities", filter=Q(cities__is_active=True)),
        ).order_by("-city_count")
        out = []
        for p in provinces:
            top = p.cities.filter(is_active=True).order_by("-population")[:6]
            out.append({**province_data(p), "city_count": p.city_count, "top_cities": [city_brief(c) for c in top]})
        return Response(out)


@method_decorator(CACHE, name="get")
class ProvinceDetailView(APIView):
    """Une province et toutes ses villes."""

    def get(self, request, province):
        p = find_province(province)
        cities = p.cities.filter(is_active=True).annotate(hoods=Count("neighborhoods"))
        return Response({
            **province_data(p),
            "cities": [{"name": c.name, "slug": c.slug, "population": c.population, "neighborhoods": c.hoods}
                       for c in cities.order_by("name")],
        })


@method_decorator(CACHE, name="get")
class CityDetailView(APIView):
    """Page locale : ville, quartiers, villes voisines, distance de l'entrepôt et délai estimé."""

    def get(self, request, province, slug):
        p = find_province(province)
        city = get_object_or_404(City.objects.select_related("province"), province=p, slug=slug, is_active=True)
        origin = settings.SHIPPING_ORIGIN

        # Villes voisines (toutes provinces) : recherche dans une fenêtre qui s'élargit au besoin
        nearby = []
        for span in (0.5, 1.5, 4, 12):
            qs = City.objects.select_related("province").filter(
                is_active=True,
                latitude__range=(city.latitude - span, city.latitude + span),
                longitude__range=(city.longitude - span * 1.5, city.longitude + span * 1.5),
            ).exclude(pk=city.pk)
            if qs.count() >= 12 or span == 12:
                seen, nearby = {city.name}, []
                for c in sorted(qs, key=lambda c: distance_km(city.latitude, city.longitude, c.latitude, c.longitude)):
                    if c.name not in seen:  # homonymes (village et ville du même nom) : un seul lien
                        seen.add(c.name)
                        nearby.append(c)
                    if len(nearby) == 12:
                        break
                break

        return Response({
            "name": city.name,
            "slug": city.slug,
            "population": city.population,
            "latitude": city.latitude,
            "longitude": city.longitude,
            "province": province_data(p),
            "distance_km": round(distance_km(origin["lat"], origin["lng"], city.latitude, city.longitude)),
            "origin": origin["city"],
            "neighborhoods": [{"name": n.name, "slug": n.slug, "population": n.population}
                              for n in city.neighborhoods.filter(is_active=True)],
            "nearby": [
                {**city_brief(c, city), "province": c.province.code, "province_slug_fr": c.province.slug_fr,
                 "province_slug_en": c.province.slug_en}
                for c in nearby
            ],
            "rank_in_province": p.cities.filter(is_active=True, population__gt=city.population).count() + 1,
            "free_shipping_threshold": settings.SHOP["FREE_SHIPPING_THRESHOLD"],
        })


@method_decorator(CACHE, name="get")
class NeighborhoodDetailView(APIView):
    """Page locale d'un quartier : sa ville, les quartiers voisins, distance et délai."""

    def get(self, request, province, slug, neighborhood):
        p = find_province(province)
        city = get_object_or_404(City, province=p, slug=slug, is_active=True)
        hood = get_object_or_404(Neighborhood, city=city, slug=neighborhood, is_active=True)
        origin = settings.SHIPPING_ORIGIN
        lat, lng = (hood.latitude, hood.longitude) if hood.latitude is not None else (city.latitude, city.longitude)

        def dist(n):
            return distance_km(lat, lng, n.latitude, n.longitude) if n.latitude is not None else 9999

        siblings = sorted(city.neighborhoods.filter(is_active=True).exclude(pk=hood.pk), key=dist)
        return Response({
            "name": hood.name,
            "slug": hood.slug,
            "population": hood.population,
            "latitude": lat,
            "longitude": lng,
            "city": {"name": city.name, "slug": city.slug, "population": city.population,
                     "neighborhood_count": len(siblings) + 1},
            "province": province_data(p),
            "distance_km": round(distance_km(origin["lat"], origin["lng"], lat, lng)),
            "city_center_km": round(distance_km(lat, lng, city.latitude, city.longitude), 1),
            "origin": origin["city"],
            "nearby": [{"name": n.name, "slug": n.slug, "distance_km": round(dist(n), 1)} for n in siblings[:12]],
            "free_shipping_threshold": settings.SHOP["FREE_SHIPPING_THRESHOLD"],
        })


@method_decorator(CACHE, name="get")
class SitemapView(APIView):
    """Liste compacte de toutes les pages locales (pour le sitemap)."""

    def get(self, request):
        provinces = list(Province.objects.values("code", "slug_fr", "slug_en"))
        slugs = {p["code"]: p for p in provinces}
        cities = City.objects.filter(is_active=True).select_related("province").order_by("-population")
        hoods = Neighborhood.objects.filter(is_active=True, city__is_active=True).values_list(
            "city__province__code", "city__slug", "slug")
        return Response({
            "provinces": provinces,
            "cities": [[slugs[c.province.code]["slug_fr"], slugs[c.province.code]["slug_en"], c.slug, c.population] for c in cities],
            "neighborhoods": [[slugs[code]["slug_fr"], slugs[code]["slug_en"], city, hood] for code, city, hood in hoods],
        })
