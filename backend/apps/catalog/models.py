from django.db import models
from django.utils.text import slugify


class SluggedModel(models.Model):
    """Génère automatiquement un slug unique à partir de `name`."""

    name = models.CharField("nom", max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name)[:200] or "item"
            slug, i = base, 2
            while type(self).objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, i = f"{base}-{i}", i + 1
            self.slug = slug
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Category(SluggedModel):
    parent = models.ForeignKey(
        "self", null=True, blank=True, related_name="children", on_delete=models.CASCADE
    )
    name_en = models.CharField("nom (anglais)", max_length=200, blank=True)
    description = models.TextField(blank=True)
    description_en = models.TextField("description (anglais)", blank=True)
    icon = models.CharField(
        max_length=50, blank=True, help_text="Nom d'icône lucide (ex. : droplets, filter, flame)"
    )
    position = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = "catégorie"
        ordering = ["position", "name"]


class Brand(SluggedModel):
    logo = models.ImageField(upload_to="brands/", blank=True, null=True)
    website = models.URLField(blank=True)

    class Meta:
        verbose_name = "marque"
        ordering = ["name"]


class SuppressionSystem(SluggedModel):
    """Système d'extinction / équipement auquel une pièce est compatible
    (ex. : Kidde WHDR, Ansul R-102, Perfect Fry PFA)."""

    brand = models.ForeignKey(Brand, null=True, blank=True, on_delete=models.SET_NULL)
    description = models.TextField(blank=True)

    class Meta:
        verbose_name = "système compatible"
        verbose_name_plural = "systèmes compatibles"
        ordering = ["name"]


class Product(SluggedModel):
    sku = models.CharField("SKU", max_length=64, unique=True)
    mpn = models.CharField("n° pièce fabricant", max_length=64, blank=True)
    category = models.ForeignKey(Category, related_name="products", on_delete=models.PROTECT)
    brand = models.ForeignKey(
        Brand, related_name="products", null=True, blank=True, on_delete=models.SET_NULL
    )
    systems = models.ManyToManyField(
        SuppressionSystem, related_name="products", blank=True, verbose_name="systèmes compatibles"
    )
    name_en = models.CharField("nom (anglais)", max_length=200, blank=True)
    short_description = models.CharField(max_length=300, blank=True)
    short_description_en = models.CharField("résumé (anglais)", max_length=300, blank=True)
    description = models.TextField(blank=True)
    description_en = models.TextField("description (anglais)", blank=True)
    specs = models.JSONField(
        "caractéristiques", default=dict, blank=True,
        help_text='Ex. : {"Filetage": "3/8 po NPT femelle", "Matériau": "Acier chromé"}',
    )
    specs_en = models.JSONField("caractéristiques (anglais)", default=dict, blank=True)
    price = models.DecimalField("prix", max_digits=10, decimal_places=2)
    compare_at_price = models.DecimalField(
        "prix barré", max_digits=10, decimal_places=2, null=True, blank=True
    )
    stock = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=5)
    pack_size = models.PositiveIntegerField("unités par paquet", default=1)
    weight_kg = models.DecimalField(max_digits=7, decimal_places=3, null=True, blank=True)
    is_active = models.BooleanField("en ligne", default=True)
    is_featured = models.BooleanField("en vedette", default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "produit"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["is_active", "category"])]

    @property
    def in_stock(self) -> bool:
        return self.stock > 0

    @property
    def is_low_stock(self) -> bool:
        return 0 < self.stock <= self.low_stock_threshold


class ProductImage(models.Model):
    product = models.ForeignKey(Product, related_name="images", on_delete=models.CASCADE)
    image = models.ImageField(upload_to="products/")
    alt = models.CharField("libellé / angle de vue", max_length=200, blank=True)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["position", "id"]
