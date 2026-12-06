from django.contrib import admin

from .models import Brand, Category, Product, ProductImage, SuppressionSystem


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "sku", "category", "brand", "price", "stock", "is_active", "is_featured"]
    list_filter = ["is_active", "is_featured", "category", "brand"]
    list_editable = ["price", "stock", "is_active"]
    search_fields = ["name", "sku", "mpn"]
    filter_horizontal = ["systems"]
    inlines = [ProductImageInline]


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "parent", "position"]
    prepopulated_fields = {"slug": ["name"]}


@admin.register(Brand)
class BrandAdmin(admin.ModelAdmin):
    list_display = ["name", "website"]
    prepopulated_fields = {"slug": ["name"]}


@admin.register(SuppressionSystem)
class SystemAdmin(admin.ModelAdmin):
    list_display = ["name", "brand"]
    prepopulated_fields = {"slug": ["name"]}
