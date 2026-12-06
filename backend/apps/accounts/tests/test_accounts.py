import re
from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from django.utils import timezone

from apps.accounts import verification
from apps.accounts.models import EmailVerification
from apps.orders.models import Order

pytestmark = pytest.mark.django_db
User = get_user_model()

REGISTER = {"email": "Nouveau@Exemple.ca", "password": "Feu-2026-ok", "password_confirm": "Feu-2026-ok", "first_name": "Marc", "last_name": "Tremblay"}


def code_from_mail(msg) -> str:
    return re.match(r"([A-Z0-9]{6}) —", msg.subject).group(1)


class TestRegister:
    def test_creates_account_and_sends_code(self, api):
        r = api.post("/api/auth/register/", REGISTER, format="json")
        assert r.status_code == 201
        assert r.data["access"] and r.data["refresh"]
        assert r.data["user"]["email"] == "nouveau@exemple.ca"  # normalisé
        assert r.data["user"]["email_verified"] is False
        assert len(mail.outbox) == 1 and mail.outbox[0].to == ["nouveau@exemple.ca"]
        assert code_from_mail(mail.outbox[0]) in mail.outbox[0].body

    def test_password_confirmation_must_match(self, api):
        r = api.post("/api/auth/register/", {**REGISTER, "password_confirm": "autre-chose"}, format="json")
        assert r.status_code == 400 and r.data["password_confirm"] == ["password_mismatch"]
        assert not User.objects.exists()

    def test_duplicate_email(self, api, customer):
        r = api.post("/api/auth/register/", {**REGISTER, "email": "CLIENT@exemple.ca"}, format="json")
        assert r.status_code == 400 and "email_taken" in str(r.data)

    def test_weak_password_error_is_translated(self, api):
        body = {**REGISTER, "password": "12345678", "password_confirm": "12345678"}
        fr = api.post("/api/auth/register/", body, format="json", HTTP_ACCEPT_LANGUAGE="fr")
        en = api.post("/api/auth/register/", body, format="json", HTTP_ACCEPT_LANGUAGE="en")
        assert fr.status_code == en.status_code == 400
        assert str(fr.data) != str(en.data)

    def test_login_with_jwt(self, api, customer):
        r = api.post("/api/auth/token/", {"username": "client@exemple.ca", "password": "Feu-2026-ok"}, format="json")
        assert r.status_code == 200 and "access" in r.data


class TestVerificationCode:
    def test_code_format_letters_and_digits(self):
        for _ in range(200):
            code = verification.generate_code()
            assert len(code) == 6 and code.isalnum() and code.isupper()
            assert any(c.isalpha() for c in code) and any(c.isdigit() for c in code)
            assert not set(code) & set("0O1IL")  # pas de caractères ambigus

    def test_code_is_stored_hashed(self, make_user):
        user = make_user(verified=False)
        verification.send_code(user)
        code = code_from_mail(mail.outbox[-1])
        assert code not in EmailVerification.objects.get(user=user).code_hash

    def test_verify_flow(self, api, make_user):
        user = make_user(verified=False)
        api.force_authenticate(user)
        verification.send_code(user)
        code = code_from_mail(mail.outbox[-1])
        bad = api.post("/api/auth/verify-email/", {"code": "ZZZZ22"}, format="json")
        assert bad.status_code == 400 and bad.data["code"] == ["code_invalid"] and bad.data["attempts_left"] == 4
        ok = api.post("/api/auth/verify-email/", {"code": f" {code.lower()[:3]}-{code.lower()[3:]} "}, format="json")
        assert ok.status_code == 200 and ok.data["email_verified"] is True
        # un code ne sert qu'une fois
        user.profile.email_verified_at = None
        user.profile.save()
        assert api.post("/api/auth/verify-email/", {"code": code}, format="json").status_code == 400

    def test_expired_code(self, api, make_user):
        user = make_user(verified=False)
        api.force_authenticate(user)
        verification.send_code(user)
        EmailVerification.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
        r = api.post("/api/auth/verify-email/", {"code": code_from_mail(mail.outbox[-1])}, format="json")
        assert r.data["code"] == ["code_expired"]

    def test_locked_after_max_attempts(self, api, make_user):
        user = make_user(verified=False)
        api.force_authenticate(user)
        verification.send_code(user)
        code = code_from_mail(mail.outbox[-1])
        for _ in range(5):
            api.post("/api/auth/verify-email/", {"code": "ZZZZ22"}, format="json")
        r = api.post("/api/auth/verify-email/", {"code": code}, format="json")
        assert r.status_code == 400, r.data
        assert r.data["code"] == ["too_many_attempts"]

    def test_resend_cooldown_and_invalidates_old_code(self, api, make_user):
        user = make_user(verified=False)
        api.force_authenticate(user)
        verification.send_code(user)
        old = code_from_mail(mail.outbox[-1])
        r = api.post("/api/auth/verify-email/resend/")
        assert r.status_code == 429 and r.data["detail"] == "resend_too_soon"
        EmailVerification.objects.update(created_at=timezone.now() - timedelta(minutes=2))
        assert api.post("/api/auth/verify-email/resend/").status_code == 200
        new = code_from_mail(mail.outbox[-1])
        if new != old:
            assert api.post("/api/auth/verify-email/", {"code": old}, format="json").status_code == 400
        assert api.post("/api/auth/verify-email/", {"code": new}, format="json").status_code == 200

    def test_email_is_sent_in_profile_language(self, make_user):
        user = make_user(verified=False)
        user.profile.language = "en"
        user.profile.save()
        verification.send_code(user)
        assert "verification code" in mail.outbox[-1].subject


class TestAccount:
    def test_me_requires_auth(self, api):
        assert api.get("/api/auth/me/").status_code == 401

    def test_update_profile(self, customer_api):
        r = customer_api.patch("/api/auth/me/", {"city": "Laval", "language": "en"}, format="json")
        assert r.status_code == 200 and r.data["city"] == "Laval" and r.data["language"] == "en"

    def test_change_password(self, customer_api, customer):
        bad = customer_api.post("/api/auth/password/", {"current_password": "nope", "new_password": "Nouveau-2026", "new_password_confirm": "Nouveau-2026"}, format="json")
        assert bad.status_code == 400 and "wrong_password" in str(bad.data)
        mismatch = customer_api.post("/api/auth/password/", {"current_password": "Feu-2026-ok", "new_password": "Nouveau-2026", "new_password_confirm": "x"}, format="json")
        assert mismatch.status_code == 400 and "password_mismatch" in str(mismatch.data)
        ok = customer_api.post("/api/auth/password/", {"current_password": "Feu-2026-ok", "new_password": "Nouveau-2026", "new_password_confirm": "Nouveau-2026"}, format="json")
        assert ok.status_code == 200
        customer.refresh_from_db()
        assert customer.check_password("Nouveau-2026")

    def test_orders_are_private(self, api, make_user):
        alice, bob = make_user("alice@exemple.ca"), make_user("bob@exemple.ca")
        Order.objects.create(user=bob, first_name="B", last_name="B", email=bob.email, address="x", city="y", postal_code="z")
        api.force_authenticate(alice)
        assert api.get("/api/auth/orders/").data["count"] == 0
        number = Order.objects.get().number
        assert api.get(f"/api/auth/orders/{number}/").status_code == 404
        assert api.post(f"/api/auth/orders/{number}/pay/").status_code == 404
