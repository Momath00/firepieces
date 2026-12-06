from django.conf import settings
from django.db import models


class CustomerProfile(models.Model):
    """Informations client (coordonnées et adresse de livraison par défaut)."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, related_name="profile", on_delete=models.CASCADE)
    company = models.CharField("entreprise", max_length=150, blank=True)
    phone = models.CharField("téléphone", max_length=30, blank=True)
    address = models.CharField("adresse", max_length=255, blank=True)
    city = models.CharField("ville", max_length=100, blank=True)
    province = models.CharField(max_length=50, default="QC", blank=True)
    postal_code = models.CharField("code postal", max_length=10, blank=True)
    country = models.CharField("pays", max_length=50, default="Canada", blank=True)
    language = models.CharField("langue", max_length=2, choices=[("fr", "Français"), ("en", "English")], default="fr")
    email_verified_at = models.DateTimeField("courriel vérifié le", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "profil client"
        verbose_name_plural = "profils clients"

    def __str__(self):
        return self.user.email or self.user.username


class EmailVerification(models.Model):
    """Code de vérification du courriel (6 caractères lettres + chiffres, stocké haché)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="email_codes", on_delete=models.CASCADE)
    code_hash = models.CharField(max_length=64)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
