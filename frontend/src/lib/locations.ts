import type { Locale } from "@/i18n/config";
import { api } from "./api";

export type ProvinceInfo = {
  code: string; name_fr: string; name_en: string; slug_fr: string; slug_en: string; delivery_min: number; delivery_max: number;
};
export type CityBrief = { name: string; slug: string; population: number };
export type ProvinceSummary = ProvinceInfo & { city_count: number; top_cities: CityBrief[] };
export type ProvinceDetail = ProvinceInfo & { cities: (CityBrief & { neighborhoods: number })[] };
export type CityDetail = CityBrief & {
  latitude: number; longitude: number; province: ProvinceInfo; distance_km: number; origin: string;
  neighborhoods: { name: string; population: number }[];
  nearby: (CityBrief & { distance_km: number; province: string; province_slug_fr: string; province_slug_en: string })[];
  rank_in_province: number; free_shipping_threshold: number;
};
export type LocationsSitemap = { provinces: { code: string; slug_fr: string; slug_en: string }[]; cities: [string, string, string, number][] };

const DAY = 60 * 60 * 24;

export const locations = {
  provinces: () => api<ProvinceSummary[]>("/locations/", { revalidate: DAY }),
  province: (key: string) => api<ProvinceDetail>(`/locations/${encodeURIComponent(key)}/`, { revalidate: DAY }),
  city: (province: string, slug: string) =>
    api<CityDetail>(`/locations/${encodeURIComponent(province)}/${encodeURIComponent(slug)}/`, { revalidate: DAY }),
  sitemap: () => api<LocationsSitemap>("/locations/sitemap/", { revalidate: DAY }),
};

/** Segment d'URL localisé : /fr/livraison/… et /en/delivery/… */
export const LOCATION_SEGMENT: Record<Locale, string> = { fr: "livraison", en: "delivery" };

export function locationPath(lang: Locale, provinceSlug?: string, citySlug?: string) {
  return ["", lang, LOCATION_SEGMENT[lang], provinceSlug, citySlug].filter((s) => s !== undefined).join("/");
}

export const provinceName = (p: ProvinceInfo, lang: Locale) => (lang === "fr" ? p.name_fr : p.name_en);
export const provinceSlug = (p: { slug_fr: string; slug_en: string }, lang: Locale) => (lang === "fr" ? p.slug_fr : p.slug_en);

/** « au Québec », « en Ontario », « à l'Île-du-Prince-Édouard »… / « in Ontario » */
const FR_PREP: Record<string, string> = {
  QC: "au", ON: "en", NB: "au", NS: "en", PE: "à l'", NL: "à", MB: "au", SK: "en", AB: "en", BC: "en", YT: "au", NT: "dans les", NU: "au",
};
export function inProvince(p: ProvinceInfo, lang: Locale) {
  if (lang === "en") return `in ${p.name_en}`;
  const prep = FR_PREP[p.code] ?? "en";
  return prep.endsWith("'") ? `${prep}${p.name_fr}` : `${prep} ${p.name_fr}`;
}

/** Les URL de la page dans les deux langues (canonique + hreflang). */
export function alternatesFor(paths: Record<Locale, string>, lang: Locale) {
  return { canonical: paths[lang], languages: { "fr-CA": paths.fr, "en-CA": paths.en, "x-default": paths.fr } };
}
