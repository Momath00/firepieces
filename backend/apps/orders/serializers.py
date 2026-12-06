from decimal import Decimal

from django.db import transaction
from django.db.models import F
from rest_framework import serializers

from apps.catalog.models import Product

from .models import Order, OrderItem
from .services import compute_totals


class OrderItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    product_slug = serializers.CharField(source="product.slug", read_only=True, default=None)

    class Meta:
        model = OrderItem
        fields = ["id", "product", "product_slug", "name", "sku", "unit_price", "quantity", "line_total"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    customer_name = serializers.CharField(read_only=True)
    customer_id = serializers.IntegerField(source="user_id", read_only=True)

    class Meta:
        model = Order
        fields = [
            "id", "number", "status", "status_display", "customer_name", "first_name",
            "last_name", "company", "email", "phone", "address", "city", "province",
            "postal_code", "country", "notes", "subtotal", "shipping", "tax_tps", "tax_tvq",
            "total", "tracking_number", "items", "customer_id", "paid_at", "card_brand", "card_last4",
            "payment_error", "refunded_at", "payment_intent_id", "created_at", "updated_at",
        ]


class CartLineSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=999)


class CheckoutSerializer(serializers.ModelSerializer):
    items = CartLineSerializer(many=True, write_only=True)

    class Meta:
        model = Order
        fields = [
            "first_name", "last_name", "company", "email", "phone", "address", "city",
            "province", "postal_code", "country", "notes", "items",
        ]

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Le panier est vide.")
        merged: dict[int, int] = {}
        for line in items:
            merged[line["product_id"]] = merged.get(line["product_id"], 0) + line["quantity"]
        return merged

    @transaction.atomic
    def create(self, validated):
        lines: dict[int, int] = validated.pop("items")
        products = {
            p.pk: p
            for p in Product.objects.select_for_update().filter(pk__in=lines, is_active=True)
        }
        errors = []
        for pid, qty in lines.items():
            p = products.get(pid)
            if p is None:
                errors.append(f"Produit #{pid} introuvable.")
            elif p.stock < qty:
                errors.append(f"Stock insuffisant pour « {p.name} » (disponible : {p.stock}).")
        if errors:
            raise serializers.ValidationError({"items": errors})

        subtotal = sum((products[pid].price * qty for pid, qty in lines.items()), Decimal("0"))
        order = Order.objects.create(
            **validated, **compute_totals(subtotal, validated.get("province", "QC"))
        )
        OrderItem.objects.bulk_create(
            OrderItem(
                order=order, product=products[pid], name=products[pid].name,
                sku=products[pid].sku, unit_price=products[pid].price, quantity=qty,
            )
            for pid, qty in lines.items()
        )
        for pid, qty in lines.items():
            Product.objects.filter(pk=pid).update(stock=F("stock") - qty)
        return order

    def to_representation(self, instance):
        return OrderSerializer(instance, context=self.context).data


class QuoteSerializer(serializers.Serializer):
    items = CartLineSerializer(many=True)
    province = serializers.CharField(default="QC")
