from django.contrib import admin

from .models import Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ["product", "name", "sku", "unit_price", "quantity"]


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["number", "customer_name", "email", "status", "total", "created_at"]
    list_filter = ["status", "province"]
    search_fields = ["number", "email", "last_name", "company"]
    readonly_fields = ["number", "subtotal", "shipping", "tax_tps", "tax_tvq", "total"]
    inlines = [OrderItemInline]
