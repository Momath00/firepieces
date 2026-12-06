import type { Locale } from "@/i18n/config";

const intl = (lang: Locale) => (lang === "fr" ? "fr-CA" : "en-CA");

export function formatPrice(value: string | number | null | undefined, lang: Locale) {
  return new Intl.NumberFormat(intl(lang), { style: "currency", currency: "CAD" }).format(Number(value ?? 0));
}

export function formatDate(value: string, lang: Locale, withTime = false) {
  return new Intl.DateTimeFormat(intl(lang), {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  }).format(new Date(value));
}

export function formatNumber(value: number, lang: Locale) {
  return new Intl.NumberFormat(intl(lang)).format(value);
}
