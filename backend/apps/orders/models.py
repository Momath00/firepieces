import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models, transaction
from django.db.models import F


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "En attente de paiement"
        PAID = "paid", "Payée"
        PROCESSING = "processing", "En préparation"
        SHIPPED = "shipped", "Expédiée"
        DELIVERED = "delivered", "Livrée"
        CANCELLED = "cancelled", "Annulée"

    number = models.CharField(max_length=20, unique=True, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, related_name="orders", null=True, blank=True,
        on_delete=models.SET_NULL, verbose_name="compte client",
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)

    # Client
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    company = models.CharField(max_length=150, blank=True)
    email = models.EmailField()
    phone = models.CharField(max_length=30, blank=True)

    # Livraison
    address = models.CharField(max_length=255)
    city = models.CharField(max_length=100)
    province = models.CharField(max_length=50, default="QC")
    postal_code = models.CharField(max_length=10)
    country = models.CharField(max_length=50, default="Canada")
    notes = models.TextField(blank=True)

    # Montants
    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    shipping = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    tax_tps = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    tax_tvq = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))
    total = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"))

    tracking_number = models.CharField("n° de suivi", max_length=100, blank=True)

    # Paiement Stripe
    payment_intent_id = models.CharField(max_length=100, blank=True, db_index=True)
    paid_at = models.DateTimeField("payée le", null=True, blank=True)
    card_brand = models.CharField("carte", max_length=20, blank=True)
    card_last4 = models.CharField("4 derniers chiffres", max_length=4, blank=True)
    payment_error = models.CharField("dernière erreur de paiement", max_length=255, blank=True)
    payment_failures = models.PositiveSmallIntegerField("paiements refusés", default=0)
    # Identifiant aléatoire envoyé à Stripe : lie un paiement à cette commande précise
    payment_ref = models.UUIDField("référence de paiement", default=uuid.uuid4, editable=False, unique=True)
    refunded_at = models.DateTimeField("remboursée le", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "commande"
        ordering = ["-created_at"]

    def __str__(self):
        return self.number

    @property
    def customer_name(self):
        return f"{self.first_name} {self.last_name}".strip()

    def save(self, *args, **kwargs):
        creating = self.pk is None
        if creating and not self.number:
            self.number = f"TMP-{uuid.uuid4().hex[:12]}"  # unique même en cas de commandes simultanées
        super().save(*args, **kwargs)
        if creating and self.number.startswith("TMP-"):
            self.number = f"CMD-{self.pk:06d}"
            super().save(update_fields=["number"])

    @transaction.atomic
    def set_status(self, new_status: str):
        """Change le statut ; remet le stock en place si la commande est annulée."""
        from apps.catalog.models import Product

        if new_status == self.status:
            return
        if new_status == self.Status.CANCELLED:
            for item in self.items.exclude(product=None):
                Product.objects.filter(pk=item.product_id).update(stock=F("stock") + item.quantity)
        elif self.status == self.Status.CANCELLED:
            raise ValueError("Une commande annulée ne peut pas être réactivée.")
        self.status = new_status
        self.save(update_fields=["status", "updated_at"])


class OrderItem(models.Model):
    order = models.ForeignKey(Order, related_name="items", on_delete=models.CASCADE)
    product = models.ForeignKey(
        "catalog.Product", related_name="order_items", null=True, on_delete=models.SET_NULL
    )
    name = models.CharField(max_length=200)
    sku = models.CharField(max_length=64)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField()

    @property
    def line_total(self):
        return self.unit_price * self.quantity
