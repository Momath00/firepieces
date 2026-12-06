from django.db.models import Count, Max, Min, Q
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .filters import ProductFilter
from .models import Brand, Category, Product, SuppressionSystem
from .serializers import (
    BrandSerializer, CategorySerializer, ProductDetailSerializer,
    ProductListSerializer, SystemSerializer,
)

ACTIVE = Q(products__is_active=True)


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = CategorySerializer
    lookup_field = "slug"
    pagination_class = None
    queryset = Category.objects.annotate(product_count=Count("products", filter=ACTIVE)).order_by("position", "name")


class BrandViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = BrandSerializer
    lookup_field = "slug"
    pagination_class = None
    queryset = Brand.objects.annotate(product_count=Count("products", filter=ACTIVE)).order_by("name")


class SystemViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = SystemSerializer
    lookup_field = "slug"
    pagination_class = None
    queryset = SuppressionSystem.objects.select_related("brand").annotate(
        product_count=Count("products", filter=ACTIVE)
    ).order_by("name")


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    lookup_field = "slug"
    filterset_class = ProductFilter
    search_fields = [
        "name", "name_en", "sku", "mpn", "short_description", "short_description_en",
        "description", "description_en", "brand__name",
    ]
    ordering_fields = ["price", "created_at", "name"]

    def get_queryset(self):
        return (
            Product.objects.filter(is_active=True)
            .select_related("category", "brand")
            .prefetch_related("images", "systems")
        )

    def get_serializer_class(self):
        return ProductDetailSerializer if self.action == "retrieve" else ProductListSerializer

    @action(detail=True)
    def related(self, request, slug=None):
        product = self.get_object()
        qs = self.get_queryset().filter(category=product.category).exclude(pk=product.pk)[:4]
        return Response(ProductListSerializer(qs, many=True, context={"request": request}).data)

    @action(detail=False, url_path="price-range")
    def price_range(self, request):
        agg = self.get_queryset().aggregate(min=Min("price"), max=Max("price"))
        return Response(agg)
