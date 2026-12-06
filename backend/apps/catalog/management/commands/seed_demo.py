"""Données de démonstration : catalogue de pièces d'extinction pour cuisines
commerciales + commandes fictives pour le tableau de bord.

    python manage.py seed_demo            # n'ajoute rien si le catalogue existe déjà
    python manage.py seed_demo --force    # ajoute même si des produits existent
"""
import os
import random
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.catalog.models import Brand, Category, Product, SuppressionSystem
from apps.orders.models import Order, OrderItem
from apps.orders.services import compute_totals

CATEGORIES = [
    ("Buses de décharge", "droplets", "Buses pour hottes, plénums, conduits et appareils de cuisson."),
    ("Joints & capuchons", "circle-dot", "Joints de buse, capuchons anti-graisse et disques d'étanchéité."),
    ("Filtres", "filter", "Filtres à graisse, cartouches et kits de filtration."),
    ("Liens fusibles", "thermometer", "Liens fusibles et détecteurs thermiques toutes températures."),
    ("Agents & cylindres", "cylinder", "Agent humide, cartouches de gaz propulseur et cylindres."),
    ("Moteurs & ventilateurs", "fan", "Moteurs et soufflantes pour systèmes de filtration autonomes."),
    ("Déclencheurs & câbles", "cable", "Postes manuels, câbles, poulies et accessoires mécaniques."),
]

CATEGORIES_EN = {
    "Buses de décharge": ("Discharge nozzles", "Nozzles for hoods, plenums, ducts and cooking appliances."),
    "Joints & capuchons": ("Seals & blow-off caps", "Nozzle seals, grease caps and foil discs."),
    "Filtres": ("Filters", "Grease filters, cartridges and filtration kits."),
    "Liens fusibles": ("Fusible links", "Fusible links and heat detectors for every temperature rating."),
    "Agents & cylindres": ("Agents & cylinders", "Wet chemical agent, propellant cartridges and cylinders."),
    "Moteurs & ventilateurs": ("Motors & blowers", "Motors and blowers for ventless filtration systems."),
    "Déclencheurs & câbles": ("Pull stations & cables", "Manual pull stations, cables, pulleys and mechanical accessories."),
}

# sku -> (nom anglais, résumé anglais)
PRODUCTS_EN = {
    "KD-WHDR-1N": ("Kidde WHDR nozzle — 1N (appliance)", "Appliance nozzle for Kidde WHDR wet chemical systems."),
    "KD-WHDR-2W": ("Kidde WHDR nozzle — 2W (plenum / duct)", "Wide-angle nozzle for plenums and exhaust ducts."),
    "97054KR": ("Kidde foil nozzle seal/disc — pack of 10", "Foil nozzle seal/disc — keeps grease out of the nozzle orifice."),
    "GC-RUB-25": ("Rubber blow-off cap — pack of 25", "Replacement caps for R-102 nozzles, to change at every semi-annual inspection."),
    "AN-R102-1N": ("Ansul R-102 nozzle — 1N", "Standard appliance nozzle for Ansul R-102 systems."),
    "AN-R102-2W": ("Ansul R-102 nozzle — 2W", "Dual-flow nozzle for duct and plenum protection."),
    "AM-KP-A": ("Amerex KP nozzle — Type A", "Cooking appliance nozzle for Amerex KP systems."),
    "FL-360": ("Fusible link 360 °F (182 °C)", "Standard fusible link, annual replacement recommended (NFPA 96)."),
    "FL-450": ("Fusible link 450 °F (232 °C)", "For high-temperature areas: salamanders, charbroilers."),
    "AN-LT30R": ("N₂ gas cartridge — LT-30-R", "Propellant gas cartridge for 1.5 gal R-102 systems."),
    "KD-WC-16": ("Kidde wet chemical agent — 1.6 gal", "Potassium-salt extinguishing agent to recharge WHDR cylinders."),
    "PF-2DT951C": ("Perfect Fry 2DT951C blower motor", "Replacement motor for Perfect Fry ventless automatic fryers."),
    "PF-2FV803": ("Perfect Fry 2FV803 filter kit", "Replaceable filtration cartridge for the Perfect Fry built-in hood."),
    "PF-PREF-543": ("Perfect Fry grease pre-filter", "Pre-filter that captures grease particles before the main cartridge."),
    "GF-SS-2020": ("Stainless baffle grease filter 20 × 20 in", "Dishwasher-safe baffle filter for commercial hoods."),
    "MPS-RA": ("Remote manual pull station", "Manual release station to install along the egress path."),
    "PE-90-5": ("90° pulley elbow — pack of 5", "Pulley elbows to route the detection cable through EMT conduit."),
    "CB-116-50": ("1/16 in stainless cable — 50 ft roll", "Detection and release cable for fusible link lines."),
}

SPEC_KEYS_EN = {
    "Filetage": "Thread", "Débit": "Flow", "Matériau": "Material", "Homologation": "Listing",
    "Application": "Application", "Type": "Type", "Quantité": "Quantity", "Compatibilité": "Compatibility",
    "Résistance": "Heat resistance", "Marquage": "Marking", "Couverture": "Coverage",
    "Température": "Temperature", "Charge": "Load", "Norme": "Standard", "Gaz": "Gas", "Usage": "Use",
    "Contenance": "Capacity", "pH": "pH", "Classe": "Class", "Tension": "Voltage", "Contenu": "Contents",
    "Remplacement": "Replacement", "Dimensions": "Dimensions", "Montage": "Mounting", "Câble": "Cable",
    "Hauteur réglementaire": "Required height", "Conduit": "Conduit", "Diamètre": "Diameter",
    "Longueur": "Length",
}

SPEC_VALUES_EN = {
    "po": "in", "femelle": "female", "mâle": "male", "Acier chromé": "Chrome-plated steel",
    "unité de débit": "flow unit", "unités de débit": "flow units", "unités": "units", "unité": "unit",
    "Plénum et conduit": "Plenum and duct", "Disque / joint en feuille": "Foil disc / seal",
    "Toutes buses WHDR": "All WHDR nozzles", "Caoutchouc silicone": "Silicone rubber",
    "Jusqu'à": "Up to", "Conduit / plénum": "Duct / plenum", "Friteuse / grille": "Fryer / griddle",
    "Azote": "Nitrogen", "Cylindre": "Cylinder", "Alcalin": "Alkaline",
    "Ventilateur centrifuge": "Centrifugal blower", "Cartouche de remplacement + préfiltre": "Replacement cartridge + pre-filter",
    "Tous les 3 mois": "Every 3 months", "Mensuel": "Monthly", "Fibre traitée": "Treated fibre",
    "Acier inoxydable": "Stainless steel", "Mural": "Wall-mounted", "Coude 90° compression": "90° compression elbow",
    "rouleau": "roll", "pi": "ft",
}


def _spec_value_en(value: str) -> str:
    for fr, en in sorted(SPEC_VALUES_EN.items(), key=lambda kv: -len(kv[0])):
        value = value.replace(fr, en)
    return value.replace(",", ".") if any(c.isdigit() for c in value) else value


BRANDS = ["Kidde", "Ansul", "Amerex", "Perfect Fry", "Pyro-Chem", "Range Guard"]

SYSTEMS = [
    ("Kidde WHDR", "Kidde"),
    ("Ansul R-102", "Ansul"),
    ("Ansul Piranha", "Ansul"),
    ("Amerex KP", "Amerex"),
    ("Pyro-Chem Kitchen Knight II", "Pyro-Chem"),
    ("Perfect Fry PFA / PFC", "Perfect Fry"),
]

# (nom, sku, mpn, catégorie, marque, systèmes, prix, prix barré, stock, paquet, vedette, specs, résumé)
PRODUCTS = [
    ("Buse Kidde WHDR — 1N (appareil)", "KD-WHDR-1N", "87-120219-001", "Buses de décharge", "Kidde",
     ["Kidde WHDR"], "64.95", None, 42, 1, True,
     {"Filetage": "3/8 po NPT femelle", "Débit": "1 unité de débit", "Matériau": "Acier chromé", "Homologation": "UL 300 / ULC"},
     "Buse de protection d'appareils pour systèmes à agent humide Kidde WHDR."),
    ("Buse Kidde WHDR — 2W (plénum / conduit)", "KD-WHDR-2W", "87-120220-001", "Buses de décharge", "Kidde",
     ["Kidde WHDR"], "71.50", None, 28, 1, False,
     {"Filetage": "3/8 po NPT femelle", "Débit": "2 unités de débit", "Application": "Plénum et conduit"},
     "Buse grand angle pour plénums et conduits d'évacuation."),
    ("Joint de buse en aluminium Kidde — paquet de 10", "97054KR", "97054KR", "Joints & capuchons", "Kidde",
     ["Kidde WHDR"], "38.90", "44.00", 120, 10, True,
     {"Type": "Disque / joint en feuille", "Quantité": "10 unités", "Compatibilité": "Toutes buses WHDR"},
     "Foil nozzle seal/disc — protège l'orifice de la buse contre la graisse."),
    ("Capuchon anti-graisse en caoutchouc — paquet de 25", "GC-RUB-25", "", "Joints & capuchons", "Ansul",
     ["Ansul R-102", "Ansul Piranha"], "29.95", None, 75, 25, False,
     {"Matériau": "Caoutchouc silicone", "Résistance": "Jusqu'à 260 °C", "Quantité": "25 unités"},
     "Capuchons de remplacement pour buses R-102, à changer à chaque inspection semestrielle."),
    ("Buse Ansul R-102 — 1N", "AN-R102-1N", "56930", "Buses de décharge", "Ansul",
     ["Ansul R-102"], "58.25", None, 35, 1, True,
     {"Filetage": "1/8 po NPT mâle", "Débit": "1 unité", "Marquage": "1N"},
     "Buse d'appareil standard pour systèmes Ansul R-102."),
    ("Buse Ansul R-102 — 2W", "AN-R102-2W", "56637", "Buses de décharge", "Ansul",
     ["Ansul R-102"], "61.40", None, 4, 1, False,
     {"Filetage": "1/8 po NPT mâle", "Débit": "2 unités", "Application": "Conduit / plénum"},
     "Buse double débit pour la protection des conduits et plénums."),
    ("Buse Amerex KP — Type A", "AM-KP-A", "16444", "Buses de décharge", "Amerex",
     ["Amerex KP"], "54.75", None, 18, 1, False,
     {"Filetage": "1/4 po NPT", "Couverture": "Friteuse / grille", "Homologation": "UL 300"},
     "Buse pour appareils de cuisson, systèmes Amerex KP."),
    ("Lien fusible 360 °F (182 °C)", "FL-360", "415739", "Liens fusibles", "Ansul",
     ["Ansul R-102", "Kidde WHDR", "Amerex KP"], "18.95", None, 200, 1, True,
     {"Température": "360 °F / 182 °C", "Charge": "Standard", "Norme": "UL"},
     "Lien fusible standard, remplacement annuel recommandé (NFPA 96)."),
    ("Lien fusible 450 °F (232 °C)", "FL-450", "415740", "Liens fusibles", "Ansul",
     ["Ansul R-102", "Kidde WHDR", "Amerex KP"], "19.95", None, 3, 1, False,
     {"Température": "450 °F / 232 °C", "Charge": "Standard", "Norme": "UL"},
     "Pour zones à haute température : salamandres, broilers au charbon."),
    ("Cartouche de gaz N₂ — LT-30-R", "AN-LT30R", "423429", "Agents & cylindres", "Ansul",
     ["Ansul R-102"], "189.00", None, 12, 1, False,
     {"Gaz": "Azote", "Usage": "Cylindre 1,5 gal", "Filetage": "Standard Ansul"},
     "Cartouche de gaz propulseur pour systèmes R-102 1,5 gal."),
    ("Agent humide Kidde — 1,6 gal", "KD-WC-16", "79694", "Agents & cylindres", "Kidde",
     ["Kidde WHDR"], "245.00", "269.00", 9, 1, True,
     {"Contenance": "1,6 gal (6 L)", "pH": "Alcalin", "Classe": "K"},
     "Agent extincteur à base de sels de potassium pour recharge de cylindres WHDR."),
    ("Moteur de soufflante Perfect Fry 2DT951C", "PF-2DT951C", "2DT951C", "Moteurs & ventilateurs", "Perfect Fry",
     ["Perfect Fry PFA / PFC"], "239.04", None, 6, 1, True,
     {"Tension": "120 V", "Type": "Ventilateur centrifuge", "Compatibilité": "PFA / PFC"},
     "Moteur de remplacement pour friteuses automatiques ventilées Perfect Fry."),
    ("Kit de filtres Perfect Fry 2FV803", "PF-2FV803", "2FV803", "Filtres", "Perfect Fry",
     ["Perfect Fry PFA / PFC"], "213.89", None, 22, 1, True,
     {"Contenu": "Cartouche de remplacement + préfiltre", "Remplacement": "Tous les 3 mois", "Compatibilité": "PFA / PFC"},
     "Cartouche de filtration remplaçable pour hotte intégrée Perfect Fry."),
    ("Préfiltre à graisse Perfect Fry", "PF-PREF-543", "2FV543", "Filtres", "Perfect Fry",
     ["Perfect Fry PFA / PFC"], "89.90", None, 0, 1, False,
     {"Matériau": "Fibre traitée", "Remplacement": "Mensuel"},
     "Préfiltre qui capte les particules de graisse avant la cartouche principale."),
    ("Filtre à graisse inox à chicanes 20 × 20 po", "GF-SS-2020", "", "Filtres", "Range Guard",
     [], "74.50", "82.00", 40, 1, False,
     {"Dimensions": "20 × 20 × 2 po", "Matériau": "Acier inoxydable 430", "Homologation": "UL 1046"},
     "Filtre à chicanes lavable au lave-vaisselle pour hottes commerciales."),
    ("Poste de déclenchement manuel à distance", "MPS-RA", "54011", "Déclencheurs & câbles", "Ansul",
     ["Ansul R-102", "Ansul Piranha"], "142.00", None, 14, 1, False,
     {"Montage": "Mural", "Câble": "1/16 po", "Hauteur réglementaire": "1,07 – 1,52 m"},
     "Station de déclenchement manuel à installer sur le chemin d'évacuation."),
    ("Poulie à coude 90° — paquet de 5", "PE-90-5", "415670", "Déclencheurs & câbles", "Kidde",
     ["Kidde WHDR", "Ansul R-102"], "48.00", None, 60, 5, False,
     {"Type": "Coude 90° compression", "Conduit": "EMT 1/2 po", "Quantité": "5 unités"},
     "Coudes à poulie pour acheminer le câble de détection dans le conduit EMT."),
    ("Câble inox 1/16 po — rouleau 50 pi", "CB-116-50", "", "Déclencheurs & câbles", "Amerex",
     ["Amerex KP", "Kidde WHDR", "Ansul R-102"], "36.75", None, 33, 1, False,
     {"Diamètre": "1/16 po", "Longueur": "50 pi (15,2 m)", "Matériau": "Acier inoxydable"},
     "Câble de détection et de déclenchement pour lignes de liens fusibles."),
]

CUSTOMERS = [
    ("Marc", "Tremblay", "Resto Chez Marc", "Montréal", "H2X 1Y4"),
    ("Julie", "Gagnon", "Protection Incendie JG", "Laval", "H7N 2K9"),
    ("Karim", "Benali", "Casse-Croûte Karim", "Québec", "G1R 3B2"),
    ("Sophie", "Roy", "Inspections SR inc.", "Longueuil", "J4K 2T5"),
    ("David", "Côté", "Bistro Le Comptoir", "Sherbrooke", "J1H 1A1"),
    ("Amina", "Diallo", "Friterie Amina", "Gatineau", "J8X 3X7"),
]


def demo_email(first: str, last: str) -> str:
    import unicodedata

    raw = f"{first}.{last}".lower()
    return unicodedata.normalize("NFKD", raw).encode("ascii", "ignore").decode() + "@exemple.ca"


class Command(BaseCommand):
    help = "Charge un catalogue de démonstration et des commandes fictives."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true")

    def handle(self, *args, force=False, **opts):
        self._ensure_admin()
        self._link_demo_customers()
        if Product.objects.exists() and not force:
            self.stdout.write("Catalogue déjà présent — rien à faire (utiliser --force).")
            return

        cats = {}
        for i, (name, icon, desc) in enumerate(CATEGORIES):
            name_en, desc_en = CATEGORIES_EN[name]
            cats[name], _ = Category.objects.get_or_create(
                name=name,
                defaults={
                    "icon": icon, "description": desc, "position": i,
                    "name_en": name_en, "description_en": desc_en,
                },
            )
        brands = {n: Brand.objects.get_or_create(name=n)[0] for n in BRANDS}
        systems = {
            n: SuppressionSystem.objects.get_or_create(name=n, defaults={"brand": brands[b]})[0]
            for n, b in SYSTEMS
        }

        products = []
        for (name, sku, mpn, cat, brand, syst, price, compare, stock, pack, featured, specs, short) in PRODUCTS:
            name_en, short_en = PRODUCTS_EN[sku]
            p, _ = Product.objects.update_or_create(
                sku=sku,
                defaults=dict(
                    name_en=name_en, short_description_en=short_en,
                    specs_en={SPEC_KEYS_EN.get(k, k): _spec_value_en(v) for k, v in specs.items()},
                    description_en=(
                        f"{short_en}\n\nMeets NFPA 17A / NFPA 96 inspection requirements. Always check "
                        "compatibility against your system's installation manual, or contact us with "
                        "the model number."
                    ),
                    name=name, mpn=mpn, category=cats[cat], brand=brands[brand],
                    price=Decimal(price), compare_at_price=Decimal(compare) if compare else None,
                    stock=stock, pack_size=pack, is_featured=featured, specs=specs,
                    short_description=short,
                    description=(
                        f"{short}\n\nPièce conforme aux exigences d'inspection NFPA 17A / NFPA 96. "
                        "Vérifiez toujours la compatibilité avec le manuel d'installation de votre système "
                        "ou contactez-nous avec le numéro de modèle."
                    ),
                ),
            )
            p.systems.set([systems[s] for s in syst])
            products.append(p)

        self._demo_orders(products)
        self._link_demo_customers()
        self.stdout.write(self.style.SUCCESS(f"{len(products)} produits et commandes de démo créés."))

    def _ensure_admin(self):
        username = os.environ.get("DJANGO_SUPERUSER_USERNAME")
        password = os.environ.get("DJANGO_SUPERUSER_PASSWORD")
        if not (username and password):
            return
        User = get_user_model()
        if not User.objects.filter(username=username).exists():
            User.objects.create_superuser(
                username, os.environ.get("DJANGO_SUPERUSER_EMAIL", ""), password
            )
            self.stdout.write(self.style.SUCCESS(f"Super-utilisateur « {username} » créé."))

    def _link_demo_customers(self):
        """Crée un compte pour chaque client de démo et lui rattache ses commandes (idempotent).
        Mot de passe des comptes de démo : client12345"""
        from apps.accounts.models import CustomerProfile

        User = get_user_model()
        for first, last, company, city, postal in CUSTOMERS:
            email = demo_email(first, last)
            orders = Order.objects.filter(email=email, user__isnull=True)
            if not orders.exists():
                continue
            user, created = User.objects.get_or_create(
                username=email, defaults={"email": email, "first_name": first, "last_name": last}
            )
            if created:
                user.set_password("client12345")
                user.save()
                first_order = orders.order_by("created_at").first()
                User.objects.filter(pk=user.pk).update(date_joined=first_order.created_at)
            profile, _ = CustomerProfile.objects.get_or_create(
                user=user,
                defaults={"company": company, "city": city, "postal_code": postal, "phone": "514-555-0100",
                          "address": orders.first().address},
            )
            if not profile.email_verified_at:
                profile.email_verified_at = timezone.now()
                profile.save(update_fields=["email_verified_at"])
            orders.update(user=user)

    def _demo_orders(self, products):
        rng = random.Random(42)
        statuses = ["delivered"] * 5 + ["shipped"] * 2 + ["processing", "paid", "pending", "cancelled"]
        now = timezone.now()
        for _ in range(48):
            first, last, company, city, postal = rng.choice(CUSTOMERS)
            picks = rng.sample(products, rng.randint(1, 4))
            lines = [(p, rng.randint(1, 5)) for p in picks]
            subtotal = sum((p.price * q for p, q in lines), Decimal("0"))
            order = Order.objects.create(
                first_name=first, last_name=last, company=company,
                email=demo_email(first, last),
                phone="514-555-0100", address=f"{rng.randint(100, 9999)} rue Principale",
                city=city, postal_code=postal, status=rng.choice(statuses),
                **compute_totals(subtotal),
            )
            OrderItem.objects.bulk_create(
                OrderItem(order=order, product=p, name=p.name, sku=p.sku, unit_price=p.price, quantity=q)
                for p, q in lines
            )
            Order.objects.filter(pk=order.pk).update(
                created_at=now - timedelta(days=rng.randint(0, 59), hours=rng.randint(0, 23))
            )
