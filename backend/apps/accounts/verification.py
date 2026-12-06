"""Vérification du courriel par code de 6 caractères (lettres ET chiffres)."""
import hashlib
import hmac
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.template.loader import render_to_string
from django.utils import timezone, translation

from .models import CustomerProfile, EmailVerification

# Sans caractères ambigus (0/O, 1/I/L) pour faciliter la saisie
LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ"
DIGITS = "23456789"
ALPHABET = LETTERS + DIGITS


class VerificationError(Exception):
    def __init__(self, code: str, **extra):
        super().__init__(code)
        self.code = code
        self.extra = extra


def generate_code(length: int | None = None) -> str:
    """Code aléatoire cryptographique contenant au moins une lettre et un chiffre."""
    length = length or settings.EMAIL_CODE["LENGTH"]
    while True:
        code = "".join(secrets.choice(ALPHABET) for _ in range(length))
        if any(c in LETTERS for c in code) and any(c in DIGITS for c in code):
            return code


def normalize(code: str) -> str:
    return "".join(ch for ch in (code or "").upper() if ch.isalnum())


def hash_code(code: str) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), normalize(code).encode(), hashlib.sha256).hexdigest()


def is_verified(user) -> bool:
    if user.is_staff:
        return True
    profile = getattr(user, "profile", None)
    return bool(profile and profile.email_verified_at)


def send_code(user) -> EmailVerification:
    cfg = settings.EMAIL_CODE
    now = timezone.now()
    last = EmailVerification.objects.filter(user=user).first()
    if last and (now - last.created_at).total_seconds() < cfg["RESEND_SECONDS"]:
        wait = cfg["RESEND_SECONDS"] - int((now - last.created_at).total_seconds())
        raise VerificationError("resend_too_soon", retry_after=wait)
    if EmailVerification.objects.filter(user=user, created_at__gte=now - timedelta(hours=1)).count() >= cfg["MAX_PER_HOUR"]:
        raise VerificationError("too_many_codes")

    code = generate_code()
    with transaction.atomic():
        EmailVerification.objects.filter(user=user, used_at__isnull=True).update(used_at=now)  # invalide les anciens
        record = EmailVerification.objects.create(
            user=user, code_hash=hash_code(code), expires_at=now + timedelta(minutes=cfg["TTL_MINUTES"])
        )

    profile, _ = CustomerProfile.objects.get_or_create(user=user)
    lang = profile.language or "fr"
    context = {"code": code, "name": user.first_name, "minutes": cfg["TTL_MINUTES"], "lang": lang}
    with translation.override(lang):
        subject = f"{code} — " + ("Votre code de vérification FirePieces" if lang == "fr" else "Your FirePieces verification code")
        text = render_to_string("accounts/email/verify_code.txt", context)
        html = render_to_string("accounts/email/verify_code.html", context)
    msg = EmailMultiAlternatives(subject, text, settings.DEFAULT_FROM_EMAIL, [user.email])
    msg.attach_alternative(html, "text/html")
    msg.send()
    return record


def verify(user, code: str) -> None:
    """Valide le code. L'erreur est levée APRÈS la transaction pour que le compteur
    d'essais soit bien enregistré (sinon le rollback l'annulerait → force brute possible)."""
    error = _check_code(user, code)
    if error:
        raise error


@transaction.atomic
def _check_code(user, code: str) -> VerificationError | None:
    record = EmailVerification.objects.select_for_update().filter(user=user, used_at__isnull=True).first()
    if record is None:
        return VerificationError("code_invalid")
    if record.expires_at < timezone.now():
        return VerificationError("code_expired")
    if record.attempts >= settings.EMAIL_CODE["MAX_ATTEMPTS"]:
        return VerificationError("too_many_attempts")
    if not hmac.compare_digest(record.code_hash, hash_code(code)):
        record.attempts += 1
        record.save(update_fields=["attempts"])
        left = settings.EMAIL_CODE["MAX_ATTEMPTS"] - record.attempts
        return VerificationError("code_invalid" if left else "too_many_attempts", attempts_left=left)
    record.used_at = timezone.now()
    record.save(update_fields=["used_at"])
    profile, _ = CustomerProfile.objects.get_or_create(user=user)
    profile.email_verified_at = timezone.now()
    profile.save(update_fields=["email_verified_at"])
    return None
