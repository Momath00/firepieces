from rest_framework.routers import DefaultRouter

from .views import BrandViewSet, CategoryViewSet, ProductViewSet, SystemViewSet

router = DefaultRouter()
router.register("categories", CategoryViewSet, basename="category")
router.register("brands", BrandViewSet, basename="brand")
router.register("systems", SystemViewSet, basename="system")
router.register("products", ProductViewSet, basename="product")

urlpatterns = router.urls
