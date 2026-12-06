from django.urls import path

from .views import CityDetailView, NeighborhoodDetailView, ProvinceDetailView, ProvinceListView, SitemapView

urlpatterns = [
    path("locations/", ProvinceListView.as_view(), name="locations"),
    path("locations/sitemap/", SitemapView.as_view(), name="locations_sitemap"),
    path("locations/<str:province>/", ProvinceDetailView.as_view(), name="province"),
    path("locations/<str:province>/<str:slug>/", CityDetailView.as_view(), name="city"),
    path("locations/<str:province>/<str:slug>/<str:neighborhood>/", NeighborhoodDetailView.as_view(), name="neighborhood"),
]
