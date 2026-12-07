"""API du tableau de bord d'administration (réservée au personnel : is_staff)."""
import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from decimal import Decimal

from django.db.models import Avg, Count, F, Q, Sum
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.models import Brand, Category, Product, ProductImage, SuppressionSystem
from apps.catalog.serializers import (
    BrandSerializer, CategorySerializer, ProductAdminSerializer,
    ProductImageSerializer, SystemSerializer,
)
from apps.orders.models import Order, OrderItem
from apps.orders.serializers import OrderSerializer

REVENUE = ~Q(status__in=[Order.Status.CANCELLED, Order.Status.PENDING])

MAX_IMAGES_PER_PRODUCT = 15
MAX_IMAGE_BYTES = 10 * 1024 * 1024
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP", "GIF", "AVIF"}


def validate_image_file(f) -> str | None:
    """Vérifie qu'un fichier envoyé est bien une image (contenu réel, pas l'extension)."""
    from PIL import Image

    if f.size > MAX_IMAGE_BYTES:
        return f"« {f.name} » dépasse 10 Mo."
    try:
        with Image.open(f) as img:
            fmt = img.format
            img.verify()
    except Exception:
        return f"« {f.name} » n'est pas une image valide."
    finally:
        f.seek(0)
    if fmt not in ALLOWED_IMAGE_FORMATS:
        return f"« {f.name} » : format {fmt} non accepté (JPEG, PNG, WebP, GIF, AVIF)."
    # Nom aléatoire et extension imposée par le contenu : un fichier « x.html » ne sera jamais
    # servi comme page web (protection XSS).
    f.name = f"{uuid.uuid4().hex}.{'jpg' if fmt == 'JPEG' else fmt.lower()}"
    return None


class StatsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        days = max(7, min(int(request.query_params.get("days", 30)), 365))
        now = timezone.now()
        start = now - timedelta(days=days)
        prev_start = start - timedelta(days=days)

        orders = Order.objects.filter(REVENUE)
        cur = orders.filter(created_at__gte=start).aggregate(
            revenue=Sum("total"), count=Count("id"), avg=Avg("total")
        )
        prev = orders.filter(created_at__gte=prev_start, created_at__lt=start).aggregate(
            revenue=Sum("total"), count=Count("id")
        )

        def growth(a, b):
            a, b = a or Decimal("0"), b or Decimal("0")
            return None if b == 0 else round(float((a - b) / b * 100), 1)

        by_day = {
            row["day"]: row
            for row in orders.filter(created_at__gte=start)
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(revenue=Sum("total"), orders=Count("id"))
        }
        series = []
        for i in range(days, -1, -1):
            d = (now - timedelta(days=i)).astimezone(timezone.get_current_timezone()).date()
            row = by_day.get(d, {})
            series.append({"date": d.isoformat(), "revenue": row.get("revenue") or 0, "orders": row.get("orders") or 0})

        top_products = (
            OrderItem.objects.filter(order__in=orders.filter(created_at__gte=start))
            .values("product_id", "name", "sku")
            .annotate(units=Sum("quantity"), revenue=Sum(F("unit_price") * F("quantity")))
            .order_by("-revenue")[:5]
        )
        low_stock = Product.objects.filter(is_active=True, stock__lte=F("low_stock_threshold")).order_by("stock")[:8]

        return Response(
            {
                "period_days": days,
                "revenue": cur["revenue"] or 0,
                "revenue_growth": growth(cur["revenue"], prev["revenue"]),
                "orders": cur["count"],
                "orders_growth": growth(cur["count"], prev["count"]),
                "average_order": round(cur["avg"] or 0, 2),
                "pending_orders": Order.objects.filter(status__in=["pending", "paid"]).count(),
                "new_customers": get_user_model().objects.filter(is_staff=False, date_joined__gte=start).count(),
                "products_active": Product.objects.filter(is_active=True).count(),
                "out_of_stock": Product.objects.filter(is_active=True, stock=0).count(),
                "series": series,
                "status_breakdown": list(Order.objects.values("status").annotate(count=Count("id"))),
                "top_products": list(top_products),
                "low_stock": [
                    {"id": p.id, "name": p.name, "sku": p.sku, "stock": p.stock, "threshold": p.low_stock_threshold}
                    for p in low_stock
                ],
                "recent_orders": OrderSerializer(Order.objects.prefetch_related("items")[:6], many=True).data,
            }
        )


class AdminProductViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminUser]
    serializer_class = ProductAdminSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    search_fields = ["name", "name_en", "sku", "mpn"]
    ordering_fields = ["name", "price", "stock", "created_at"]
    filterset_fields = ["category", "brand", "is_active", "is_featured"]

    def get_queryset(self):
        qs = Product.objects.select_related("category", "brand").prefetch_related("images", "systems")
        if self.request.query_params.get("low_stock") == "true":
            qs = qs.filter(stock__lte=F("low_stock_threshold"))
        return qs

    @action(detail=True, methods=["post"], url_path="images")
    def upload_image(self, request, pk=None):
        """Ajoute une ou plusieurs photos (champ `image` répété)."""
        product = self.get_object()
        files = request.FILES.getlist("image")
        if not files:
            return Response({"image": ["Aucun fichier reçu."]}, status=status.HTTP_400_BAD_REQUEST)
        start = product.images.count()
        if start + len(files) > MAX_IMAGES_PER_PRODUCT:
            return Response(
                {"image": [f"Maximum {MAX_IMAGES_PER_PRODUCT} photos par produit."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        errors = [msg for f in files if (msg := validate_image_file(f))]
        if errors:
            return Response({"image": errors}, status=status.HTTP_400_BAD_REQUEST)
        created = [
            ProductImage.objects.create(product=product, image=f, alt="", position=start + i)
            for i, f in enumerate(files)
        ]
        return Response(ProductImageSerializer(created, many=True, context={"request": request}).data, status=201)

    @action(detail=True, methods=["post"], url_path="images/reorder")
    def reorder_images(self, request, pk=None):
        """Réordonne les photos : {"order": [id, id, ...]} — la première devient la photo principale."""
        product = self.get_object()
        order = request.data.get("order")
        ids = set(product.images.values_list("id", flat=True))
        if not isinstance(order, list) or set(order) != ids:
            return Response({"order": ["Liste d'images invalide."]}, status=status.HTTP_400_BAD_REQUEST)
        for position, image_id in enumerate(order):
            ProductImage.objects.filter(pk=image_id, product=product).update(position=position)
        return Response(ProductImageSerializer(ProductImage.objects.filter(product=product), many=True).data)

    @action(detail=True, methods=["patch", "delete"], url_path=r"images/(?P<image_id>\d+)")
    def image_detail(self, request, pk=None, image_id=None):
        """PATCH : modifie le libellé (angle de vue) d'une photo · DELETE : supprime la photo."""
        img = get_object_or_404(ProductImage, pk=image_id, product_id=pk)
        if request.method == "PATCH":
            img.alt = str(request.data.get("alt", ""))[:200]
            img.save(update_fields=["alt"])
            return Response(ProductImageSerializer(img).data)
        img.image.delete(save=False)
        img.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class StatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices, required=False)
    tracking_number = serializers.CharField(required=False, allow_blank=True)


class AdminOrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAdminUser]
    serializer_class = OrderSerializer
    queryset = Order.objects.prefetch_related("items__product")
    filterset_fields = ["status"]
    search_fields = ["number", "email", "first_name", "last_name", "company"]
    ordering_fields = ["created_at", "total"]

    def partial_update(self, request, pk=None):
        order = self.get_object()
        s = StatusUpdateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        if "tracking_number" in s.validated_data:
            order.tracking_number = s.validated_data["tracking_number"]
            order.save(update_fields=["tracking_number", "updated_at"])
        if "status" in s.validated_data:
            new = s.validated_data["status"]
            if new == Order.Status.CANCELLED and order.paid_at and not order.refunded_at and order.payment_intent_id:
                from django.utils import timezone

                from apps.payments import stripe_service as svc

                try:  # commande payée annulée → remboursement Stripe intégral
                    svc.refund(order)
                except (svc.PaymentError, svc.PaymentNotConfigured) as e:
                    return Response({"status": [f"Remboursement Stripe impossible : {e}"]}, status=status.HTTP_502_BAD_GATEWAY)
                order.refunded_at = timezone.now()
                order.save(update_fields=["refunded_at", "updated_at"])
            elif new == Order.Status.CANCELLED and not order.paid_at and order.payment_intent_id:
                from apps.payments import stripe_service as svc

                svc.cancel_intent(order.payment_intent_id)  # empêche un paiement après annulation
            try:
                order.set_status(new)
            except ValueError as e:
                return Response({"status": [str(e)]}, status=status.HTTP_400_BAD_REQUEST)
        return Response(self.get_serializer(order).data)


class AdminCustomerViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Comptes clients (hors personnel) avec statistiques d'achat."""

    permission_classes = [IsAdminUser]
    search_fields = ["email", "first_name", "last_name", "profile__company", "profile__phone"]
    ordering_fields = ["date_joined", "orders_count", "total_spent", "last_order"]

    def get_queryset(self):
        from django.contrib.auth import get_user_model
        from django.db.models import Max

        paid = ~Q(orders__status__in=[Order.Status.CANCELLED, Order.Status.PENDING])  # commandes réellement payées
        return (
            get_user_model().objects.filter(is_staff=False)
            .select_related("profile")
            .annotate(
                orders_count=Count("orders", filter=paid, distinct=True),
                total_spent=Sum("orders__total", filter=paid),
                last_order=Max("orders__created_at"),
            )
            .order_by("-date_joined")
        )

    def _row(self, u):
        p = getattr(u, "profile", None)
        return {
            "id": u.id, "email": u.email, "first_name": u.first_name, "last_name": u.last_name,
            "company": p.company if p else "", "phone": p.phone if p else "",
            "city": p.city if p else "", "province": p.province if p else "",
            "date_joined": u.date_joined, "is_active": u.is_active,
            "orders_count": u.orders_count, "total_spent": u.total_spent or 0, "last_order": u.last_order,
        }

    def list(self, request):
        page = self.paginate_queryset(self.filter_queryset(self.get_queryset()))
        return self.get_paginated_response([self._row(u) for u in page])

    def retrieve(self, request, pk=None):
        u = self.get_object()
        orders = Order.objects.filter(user=u).prefetch_related("items")
        p = getattr(u, "profile", None)
        return Response({
            **self._row(u),
            "address": p.address if p else "", "postal_code": p.postal_code if p else "",
            "country": p.country if p else "", "language": p.language if p else "fr",
            "orders": OrderSerializer(orders, many=True).data,
        })


class _AdminCrud(viewsets.ModelViewSet):
    permission_classes = [IsAdminUser]
    pagination_class = None

    def destroy(self, request, *args, **kwargs):
        from django.db.models import ProtectedError

        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Impossible de supprimer : des produits y sont encore rattachés."},
                status=status.HTTP_400_BAD_REQUEST,
            )


class AdminCategoryViewSet(_AdminCrud):
    serializer_class = CategorySerializer
    queryset = Category.objects.annotate(product_count=Count("products")).order_by("position", "name")


class AdminBrandViewSet(_AdminCrud):
    serializer_class = BrandSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    queryset = Brand.objects.annotate(product_count=Count("products")).order_by("name")


class AdminSystemViewSet(_AdminCrud):
    serializer_class = SystemSerializer
    queryset = SuppressionSystem.objects.select_related("brand").annotate(product_count=Count("products")).order_by("name")
