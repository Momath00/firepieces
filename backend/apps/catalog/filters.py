import django_filters
from django.db.models import Q

from .models import Product


class ProductFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(method="filter_category")
    brand = django_filters.CharFilter(method="filter_csv_slug", field_name="brand__slug")
    system = django_filters.CharFilter(method="filter_csv_slug", field_name="systems__slug")
    min_price = django_filters.NumberFilter(field_name="price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="price", lookup_expr="lte")
    in_stock = django_filters.BooleanFilter(method="filter_in_stock")
    featured = django_filters.BooleanFilter(field_name="is_featured")

    class Meta:
        model = Product
        fields = []

    def filter_category(self, qs, name, value):
        # Inclut les sous-catégories
        return qs.filter(Q(category__slug=value) | Q(category__parent__slug=value))

    def filter_csv_slug(self, qs, name, value):
        slugs = [s for s in value.split(",") if s]
        return qs.filter(**{f"{name}__in": slugs}).distinct() if slugs else qs

    def filter_in_stock(self, qs, name, value):
        return qs.filter(stock__gt=0) if value else qs
