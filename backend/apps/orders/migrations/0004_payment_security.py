import uuid

from django.db import migrations, models


def fill_payment_ref(apps, schema_editor):
    Order = apps.get_model("orders", "Order")
    for order in Order.objects.only("pk").iterator():
        Order.objects.filter(pk=order.pk).update(payment_ref=uuid.uuid4())


class Migration(migrations.Migration):
    dependencies = [("orders", "0003_order_card_brand_order_card_last4_order_paid_at_and_more")]

    operations = [
        migrations.AddField(
            model_name="order",
            name="payment_failures",
            field=models.PositiveSmallIntegerField(default=0, verbose_name="paiements refusés"),
        ),
        # Ajout en 3 temps : colonne nullable, une valeur unique par commande, puis contrainte d'unicité
        migrations.AddField(
            model_name="order",
            name="payment_ref",
            field=models.UUIDField(null=True, editable=False, verbose_name="référence de paiement"),
        ),
        migrations.RunPython(fill_payment_ref, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="order",
            name="payment_ref",
            field=models.UUIDField(default=uuid.uuid4, editable=False, unique=True, verbose_name="référence de paiement"),
        ),
    ]
