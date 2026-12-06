from django.conf import settings
from rest_framework import serializers

from .models import Brand, Category, Product, ProductImage, SuppressionSystem


def media_url(file) -> str | None:
    """URL publique d'un fichier média (indépendante de l'hôte qui a fait la requête :
    le front appelle l'API via le réseau Docker interne en SSR)."""
    if not file:
        return None
    return f"{settings.PUBLIC_API_URL}{file.url}"


LANGS = {"fr", "en"}


def get_lang(request) -> str:
    """Langue demandée via ?lang=en (français par défaut). Volontairement explicite :
    le tableau de bord, qui ne passe pas `lang`, reçoit toujours les champs bruts."""
    if request is None or not hasattr(request, "query_params"):
        return "fr"
    lang = (request.query_params.get("lang") or "fr")[:2]
    return lang if lang in LANGS else "fr"


class TranslatedMixin:
    """En anglais, remplace chaque champ `x` par `x_en` s'il est renseigné (repli sur le français)."""

    translated_fields: tuple[str, ...] = ()

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if get_lang(self.context.get("request")) == "en":
            for f in self.translated_fields:
                if f in data and getattr(instance, f"{f}_en", None):
                    data[f] = getattr(instance, f"{f}_en")
        return data


class CategorySerializer(TranslatedMixin, serializers.ModelSerializer):
    translated_fields = ("name", "description")
    product_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = Category
        fields = [
            "id", "name", "name_en", "slug", "parent", "description", "description_en",
            "icon", "position", "product_count",
        ]
        read_only_fields = ["slug"]


class BrandSerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = Brand
        fields = ["id", "name", "slug", "logo", "website", "product_count"]
        read_only_fields = ["slug"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["logo"] = media_url(instance.logo)
        return data


class SystemSerializer(serializers.ModelSerializer):
    brand_name = serializers.CharField(source="brand.name", read_only=True, default=None)
    product_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = SuppressionSystem
        fields = ["id", "name", "slug", "brand", "brand_name", "description", "product_count"]
        read_only_fields = ["slug"]


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ["id", "image", "alt", "position"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["image"] = media_url(instance.image)
        return data


class ProductListSerializer(TranslatedMixin, serializers.ModelSerializer):
    translated_fields = ("name", "short_description", "description", "specs")

    category = CategorySerializer(read_only=True)
    brand = BrandSerializer(read_only=True)
    image = serializers.SerializerMethodField()
    image_hover = serializers.SerializerMethodField()
    image_count = serializers.SerializerMethodField()
    gallery = serializers.SerializerMethodField()
    in_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Product
        fields = [
            "id", "name", "slug", "sku", "mpn", "short_description", "price",
            "compare_at_price", "stock", "in_stock", "pack_size", "is_featured",
            "category", "brand", "image", "image_hover", "image_count", "gallery",
        ]

    def _image_at(self, obj, index):
        images = list(obj.images.all())  # préchargées (prefetch_related) : pas de requête en plus
        return media_url(images[index].image) if len(images) > index else None

    def get_image(self, obj):
        return self._image_at(obj, 0)

    def get_image_hover(self, obj):
        """2e photo, affichée au survol de la carte produit."""
        return self._image_at(obj, 1)

    def get_image_count(self, obj):
        return len(obj.images.all())

    def get_gallery(self, obj):
        """Toutes les faces du produit (dessus, dessous, côtés…) pour les cartes du catalogue."""
        return [{"id": i.id, "image": media_url(i.image), "alt": i.alt} for i in list(obj.images.all())[:10]]


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    systems = SystemSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + [
            "description", "specs", "images", "systems", "weight_kg",
        ]


class ProductAdminSerializer(serializers.ModelSerializer):
    """Écriture pour le tableau de bord (FK / M2M par id)."""

    images = ProductImageSerializer(many=True, read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    brand_name = serializers.CharField(source="brand.name", read_only=True, default=None)
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Product
        fields = [
            "id", "name", "name_en", "slug", "sku", "mpn", "category", "category_name", "brand",
            "brand_name", "systems", "short_description", "short_description_en", "description",
            "description_en", "specs", "specs_en", "price",
            "compare_at_price", "stock", "low_stock_threshold", "is_low_stock", "pack_size",
            "weight_kg", "is_active", "is_featured", "images", "created_at", "updated_at",
        ]
        read_only_fields = ["slug", "created_at", "updated_at"]

    def validate_specs(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Doit être un objet clé → valeur.")
        return {str(k): str(v) for k, v in value.items()}

    validate_specs_en = validate_specs
