from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings

CENT = Decimal("0.01")


def compute_totals(subtotal: Decimal, province: str = "QC") -> dict:
    shop = settings.SHOP
    shipping = (
        Decimal("0")
        if subtotal >= Decimal(shop["FREE_SHIPPING_THRESHOLD"]) or subtotal == 0
        else Decimal(shop["SHIPPING_FLAT"])
    )
    taxable = subtotal + shipping
    tps = (taxable * Decimal(shop["TAX_RATES"]["TPS"])).quantize(CENT, ROUND_HALF_UP)
    # TVQ seulement au Québec (simplification — adapter TVH selon les provinces)
    tvq = (
        (taxable * Decimal(shop["TAX_RATES"]["TVQ"])).quantize(CENT, ROUND_HALF_UP)
        if province.upper() == "QC" else Decimal("0.00")
    )
    return {
        "subtotal": subtotal.quantize(CENT),
        "shipping": shipping.quantize(CENT),
        "tax_tps": tps,
        "tax_tvq": tvq,
        "total": (taxable + tps + tvq).quantize(CENT),
    }
