from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminBrandViewSet, AdminCategoryViewSet, AdminCustomerViewSet, AdminOrderViewSet,
    AdminProductViewSet, AdminSystemViewSet, StatsView,
)

router = DefaultRouter()
router.register("products", AdminProductViewSet, basename="admin-product")
router.register("orders", AdminOrderViewSet, basename="admin-order")
router.register("categories", AdminCategoryViewSet, basename="admin-category")
router.register("brands", AdminBrandViewSet, basename="admin-brand")
router.register("systems", AdminSystemViewSet, basename="admin-system")
router.register("customers", AdminCustomerViewSet, basename="admin-customer")

urlpatterns = [path("stats/", StatsView.as_view(), name="admin-stats"), *router.urls]
