from django.contrib import admin

from .models import City, Neighborhood, Province


@admin.register(Province)
class ProvinceAdmin(admin.ModelAdmin):
    list_display = ["code", "name_fr", "name_en", "delivery_min", "delivery_max"]
    list_editable = ["delivery_min", "delivery_max"]


class NeighborhoodInline(admin.TabularInline):
    model = Neighborhood
    extra = 0
    fields = ["name", "slug", "population", "is_active"]


@admin.register(City)
class CityAdmin(admin.ModelAdmin):
    list_display = ["name", "province", "population", "is_active"]
    list_filter = ["province", "is_active"]
    list_editable = ["is_active"]
    search_fields = ["name", "slug"]
    inlines = [NeighborhoodInline]
