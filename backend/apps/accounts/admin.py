from django.contrib import admin

from .models import CustomerProfile


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "company", "phone", "city", "province", "email_verified_at", "created_at"]
    search_fields = ["user__email", "user__last_name", "company"]
