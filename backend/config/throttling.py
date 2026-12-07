"""Limites de débit (anti force brute, anti abus).

Les compteurs sont dans le cache « shared » (base de données en production) : ils sont
communs à tous les processus gunicorn, sinon chaque worker aurait son propre compteur.
"""
from django.conf import settings
from django.core.cache import caches
from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle, UserRateThrottle


class SharedCacheMixin:
    @property
    def cache(self):
        return caches["shared"]

    def get_ident(self, request):
        """IP réelle du client. Derrière un proxy qui écrase lui-même l'en-tête (Railway : X-Real-IP),
        on lit cet en-tête ; sinon, règle standard de DRF (REMOTE_ADDR / X-Forwarded-For + NUM_PROXIES)."""
        header = settings.CLIENT_IP_HEADER
        if header:
            ip = request.META.get(header, "").split(",")[0].strip()
            if ip:
                return ip
        return super().get_ident(request)


class IPThrottle(SharedCacheMixin, AnonRateThrottle):
    """Par adresse IP, que l'utilisateur soit connecté ou non."""

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class UserThrottle(SharedCacheMixin, UserRateThrottle):
    pass


class LoginIPThrottle(IPThrottle):
    scope = "login_ip"
    rate = "20/hour"


class LoginBurstThrottle(IPThrottle):
    scope = "login_burst"
    rate = "5/min"


class LoginAccountThrottle(SharedCacheMixin, SimpleRateThrottle):
    """Par compte visé : bloque la force brute répartie sur plusieurs IP."""

    scope = "login_account"
    rate = "10/hour"

    def get_cache_key(self, request, view):
        ident = str(request.data.get("username") or request.data.get("email") or "").strip().lower()
        return self.cache_format % {"scope": self.scope, "ident": ident[:254]} if ident else None


class RefreshThrottle(IPThrottle):
    scope = "token_refresh"
    rate = "60/hour"
