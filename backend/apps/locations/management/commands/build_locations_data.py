"""Construit le fichier compact des villes et quartiers canadiens à partir de GeoNames.

    python manage.py build_locations_data                      # télécharge CA.zip
    python manage.py build_locations_data --source /chemin/CA.txt

Données : GeoNames (https://www.geonames.org), licence CC-BY 4.0.
"""
import csv
import gzip
import re
import io
import json
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

from django.core.management.base import BaseCommand
from django.utils.text import slugify

from apps.locations.models import distance_km
from apps.locations.provinces import PROVINCES

GEONAMES_URL = "https://download.geonames.org/export/dump/CA.zip"
DEFAULT_OUT = Path(__file__).resolve().parents[2] / "data" / "canada.json.gz"
# Codes de recensement et libellés génériques à ne pas présenter comme quartiers
NOISE = re.compile(r"\d|^(est|ouest|nord|sud|centre|centre-nord|centre-sud|north|south|east|west|central)$", re.I)
CITY_CODES = {"PPL", "PPLA", "PPLA2", "PPLA3", "PPLA4", "PPLC", "PPLL", "PPLS", "PPLF", "PPLG"}


def norm(name: str) -> str:
    """Slug insensible aux variantes de tirets (– — ‑)."""
    return slugify(re.sub(r"[\u2010-\u2015]", "-", name))


def read_rows(source: str):
    if source.startswith("http"):
        raw = urllib.request.urlopen(source, timeout=120).read()
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            text = z.read("CA.txt").decode("utf-8")
    elif source.endswith(".zip"):
        with zipfile.ZipFile(source) as z:
            text = z.read("CA.txt").decode("utf-8")
    else:
        text = Path(source).read_text("utf-8")
    yield from csv.reader(io.StringIO(text), delimiter="\t", quoting=csv.QUOTE_NONE)


class Command(BaseCommand):
    help = "Génère apps/locations/data/canada.json.gz (villes + quartiers) depuis GeoNames."

    def add_arguments(self, parser):
        parser.add_argument("--source", default=GEONAMES_URL, help="URL ou chemin de CA.zip / CA.txt")
        parser.add_argument("--out", default=str(DEFAULT_OUT))
        parser.add_argument("--min-population", type=int, default=0, help="Population minimale d'une localité (défaut : 0 = toutes)")

    def handle(self, source, out, min_population, **opts):
        cities, sections, boroughs = [], [], []
        municipalities = {}  # (province, admin2, admin3) → nom de la municipalité (ADM3)
        for r in read_rows(source):
            if len(r) < 15 or r[10] not in PROVINCES:
                continue
            row = {"id": int(r[0]), "name": r[1].strip(), "lat": round(float(r[4]), 5), "lng": round(float(r[5]), 5),
                   "prov": PROVINCES[r[10]][0], "pop": int(r[14] or 0), "code": r[7], "adm": (r[10], r[11], r[12])}
            if r[6] == "A" and r[7] == "ADM3":
                municipalities[row["adm"]] = row["name"]
            if r[6] == "A" and r[7] == "ADM4":  # arrondissements (Montréal, Québec, Ottawa…)
                boroughs.append(row)
            elif r[6] != "P":
                continue
            elif r[7] == "PPLX":
                sections.append(row)
            elif r[7] in CITY_CODES and row["pop"] >= min_population:
                cities.append(row)

        # Un arrondissement (PPLA4 portant le nom d'un ADM4) est un quartier de sa ville, pas une ville
        borough_names = {(b["prov"], norm(b["name"])) for b in boroughs}
        is_borough = lambda c: c["code"] == "PPLA4" and (c["prov"], norm(c["name"])) in borough_names  # noqa: E731
        sections += [c for c in cities if is_borough(c)]
        cities = [c for c in cities if not is_borough(c)]
        # Les arrondissements (ADM4) connaissent leur municipalité : ils priment sur les doublons PPLX
        sections = boroughs + [s for s in sections if (s["prov"], norm(s["name"])) not in borough_names]

        # Secteurs d'une grande ville fusionnée (ex. Saint-Michel, Cartierville → Montréal) : quartiers, pas villes
        big = {}
        for c in cities:
            if c["pop"] >= 100_000:
                big.setdefault((c["prov"], c["name"]), c)
        def absorbed(c):
            parent = municipalities.get(c["adm"]) if c["adm"][2] else None
            if not parent or parent == c["name"] or c["code"] in {"PPLA", "PPLA2", "PPLC"}:
                return False
            p = big.get((c["prov"], parent))
            return bool(p and p["pop"] > c["pop"] and distance_km(c["lat"], c["lng"], p["lat"], p["lng"]) < 40)
        sections += [c for c in cities if absorbed(c)]
        cities = [c for c in cities if not absorbed(c)]

        # Localités sans population à moins de 12 km d'une métropole (≥ 500 000 hab.) : anciennes
        # municipalités fusionnées (Old Toronto, North York…) → quartiers de la métropole
        metros = [c for c in cities if c["pop"] >= 500_000]
        def in_metro(c):
            return c["pop"] == 0 and any(
                m["prov"] == c["prov"] and distance_km(c["lat"], c["lng"], m["lat"], m["lng"]) < 12 for m in metros)
        merged = [c for c in cities if in_metro(c)]
        merged_ids = {c["id"] for c in merged}
        sections += merged
        cities = [c for c in cities if c["id"] not in merged_ids]

        # Slugs uniques par province : la plus peuplée garde le nom « propre »
        cities.sort(key=lambda c: (-c["pop"], c["id"]))
        used = defaultdict(set)
        for c in cities:
            slug = slugify(c["name"])[:120] or str(c["id"])
            if slug in used[c["prov"]]:
                slug = f"{slug}-{c['id']}"
            used[c["prov"]].add(slug)
            c["slug"] = slug

        # Chaque quartier est rattaché à sa municipalité (hiérarchie GeoNames),
        # sinon à la grande ville la plus proche de sa province
        by_prov = defaultdict(list)
        by_name = {}
        for c in cities:
            by_prov[c["prov"]].append(c)
            by_name.setdefault((c["prov"], c["name"]), c)  # trié par population : la plus grande d'abord
        hoods, seen = [], set()
        for s in sections:
            if NOISE.search(s["name"]):
                continue
            parent = municipalities.get(s["adm"]) if s["adm"][2] else None
            if parent and (s["prov"], parent) in by_name:
                c = by_name[(s["prov"], parent)]
                if distance_km(s["lat"], s["lng"], c["lat"], c["lng"]) < 60 and slugify(s["name"]) != c["slug"]:
                    key = (c["id"], slugify(s["name"]))
                    if key not in seen:
                        seen.add(key)
                        hoods.append({"id": s["id"], "name": s["name"], "pop": s["pop"], "city": c["id"], "lat": s["lat"], "lng": s["lng"]})
                    continue
            best = None
            for c in by_prov[s["prov"]]:
                limit = 40 if c["pop"] >= 300000 else 35 if c["pop"] >= 50000 else 20 if c["pop"] >= 10000 else 8
                if abs(c["lat"] - s["lat"]) > 0.4:
                    continue
                d = distance_km(s["lat"], s["lng"], c["lat"], c["lng"])
                score = d - (25 if c["pop"] >= 300000 else 10 if c["pop"] >= 50000 else 0)  # favorise la ville-centre
                if d <= limit and (best is None or score < best[0]):
                    best = (score, c)
            if best and slugify(s["name"]) != best[1]["slug"] and (best[1]["id"], slugify(s["name"])) not in seen:
                seen.add((best[1]["id"], slugify(s["name"])))
                hoods.append({"id": s["id"], "name": s["name"], "pop": s["pop"], "city": best[1]["id"], "lat": s["lat"], "lng": s["lng"]})

        data = {
            "source": "GeoNames (geonames.org), CC-BY 4.0",
            "cities": [[c["id"], c["prov"], c["name"], c["slug"], c["pop"], c["lat"], c["lng"]] for c in cities],
            "neighborhoods": [[h["id"], h["city"], h["name"], h["pop"], h["lat"], h["lng"], norm(h["name"])[:120] or str(h["id"])] for h in hoods],
        }
        Path(out).parent.mkdir(parents=True, exist_ok=True)
        with gzip.open(out, "wt", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        self.stdout.write(self.style.SUCCESS(f"{len(cities)} villes, {len(hoods)} quartiers → {out}"))
