from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from .models import CustomerProfile

User = get_user_model()

PROFILE_FIELDS = ["company", "phone", "address", "city", "province", "postal_code", "country", "language"]


def tokens_for(user) -> dict:
    refresh = RefreshToken.for_user(user)
    return {"refresh": str(refresh), "access": str(refresh.access_token)}


class AccountSerializer(serializers.Serializer):
    """Compte + profil, aplatis (lecture et mise à jour)."""

    id = serializers.IntegerField(read_only=True)
    email = serializers.EmailField(read_only=True)
    username = serializers.CharField(read_only=True)
    is_staff = serializers.BooleanField(read_only=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    company = serializers.CharField(max_length=150, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    province = serializers.CharField(max_length=50, required=False, allow_blank=True)
    postal_code = serializers.CharField(max_length=10, required=False, allow_blank=True)
    country = serializers.CharField(max_length=50, required=False, allow_blank=True)
    language = serializers.ChoiceField(choices=["fr", "en"], required=False)

    def to_representation(self, user):
        profile, _ = CustomerProfile.objects.get_or_create(user=user)
        data = {
            "id": user.id, "email": user.email, "username": user.username, "is_staff": user.is_staff,
            "first_name": user.first_name, "last_name": user.last_name,
        }
        data.update({f: getattr(profile, f) for f in PROFILE_FIELDS})
        data["email_verified"] = user.is_staff or bool(profile.email_verified_at)
        return data

    def update(self, user, validated):
        for f in ("first_name", "last_name"):
            if f in validated:
                setattr(user, f, validated[f])
        user.save()
        profile, _ = CustomerProfile.objects.get_or_create(user=user)
        for f in PROFILE_FIELDS:
            if f in validated:
                setattr(profile, f, validated[f])
        profile.save()
        return user


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    company = serializers.CharField(max_length=150, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    language = serializers.ChoiceField(choices=["fr", "en"], required=False, default="fr")

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(username__iexact=value).exists() or User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("email_taken")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("password_confirm"):
            raise serializers.ValidationError({"password_confirm": ["password_mismatch"]})
        user = User(username=attrs["email"], email=attrs["email"], first_name=attrs["first_name"], last_name=attrs["last_name"])
        validate_password(attrs["password"], user)
        return attrs

    def create(self, v):
        user = User.objects.create_user(
            username=v["email"], email=v["email"], password=v["password"],
            first_name=v["first_name"], last_name=v["last_name"],
        )
        CustomerProfile.objects.create(
            user=user, company=v.get("company", ""), phone=v.get("phone", ""), language=v.get("language", "fr")
        )
        return user


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField()
    new_password = serializers.CharField(min_length=8)
    new_password_confirm = serializers.CharField()

    def validate(self, attrs):
        if attrs["new_password"] != attrs["new_password_confirm"]:
            raise serializers.ValidationError({"new_password_confirm": ["password_mismatch"]})
        return attrs

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("wrong_password")
        return value

    def validate_new_password(self, value):
        validate_password(value, self.context["request"].user)
        return value
