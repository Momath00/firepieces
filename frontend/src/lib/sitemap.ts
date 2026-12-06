import { api } from "./api";
import { locations, locationPath } from "./locations";
import { absolute } from "./site";
import type { Paginated, ProductSummary } from "./types";

/** Nombre de villes par fichier (2 URL par ville : FR + EN → 10 000 URL, limite Google : 50 000). */
export const CITIES_PER_FILE = 5000;

export type Entry = { fr: string; en: string; priority?: number; changefreq?: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** <urlset> avec les deux langues de chaque page et leurs liens hreflang réciproques. */
export function urlset(entries: Entry[]) {
  const urls = entries.flatMap((e) =>
    (["fr", "en"] as const).map((lang) => `<url><loc>${esc(absolute(e[lang]))}</loc>` +
      `<xhtml:link rel="alternate" hreflang="fr-CA" href="${esc(absolute(e.fr))}"/>` +
      `<xhtml:link rel="alternate" hreflang="en-CA" href="${esc(absolute(e.en))}"/>` +
      `<xhtml:link rel="alternate" hreflang="x-default" href="${esc(absolute(e.fr))}"/>` +
      (e.changefreq ? `<changefreq>${e.changefreq}</changefreq>` : "") +
      (e.priority !== undefined ? `<priority>${e.priority.toFixed(1)}</priority>` : "") +
      `</url>`),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>`;
}

export function sitemapIndex(names: string[]) {
  const now = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${names
    .map((n) => `<sitemap><loc>${esc(absolute(`/sitemaps/${n}`))}</loc><lastmod>${now}</lastmod></sitemap>`)
    .join("\n")}\n</sitemapindex>`;
}

export const xml = (body: string) =>
  new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });

async function allProductSlugs() {
  const slugs: string[] = [];
  for (let page = 1; page < 200; page++) {
    const r = await api<Paginated<ProductSummary>>(`/products/?page=${page}&page_size=100`, { revalidate: 3600 });
    slugs.push(...r.results.map((p) => p.slug));
    if (!r.next) break;
  }
  return slugs;
}

/** Pages générales + produits + zones (Canada et provinces). */
export async function pageEntries(): Promise<Entry[]> {
  const [slugs, geo] = await Promise.all([allProductSlugs(), locations.sitemap()]);
  return [
    { fr: "/fr", en: "/en", priority: 1, changefreq: "daily" },
    { fr: "/fr/products", en: "/en/products", priority: 0.9, changefreq: "daily" },
    ...slugs.map((s) => ({ fr: `/fr/products/${s}`, en: `/en/products/${s}`, priority: 0.8, changefreq: "weekly" })),
    { fr: locationPath("fr"), en: locationPath("en"), priority: 0.7, changefreq: "monthly" },
    ...geo.provinces.map((p) => ({ fr: locationPath("fr", p.slug_fr), en: locationPath("en", p.slug_en), priority: 0.6, changefreq: "monthly" })),
  ];
}

export async function cityEntries(chunk: number): Promise<Entry[]> {
  const { cities } = await locations.sitemap();
  return cities.slice(chunk * CITIES_PER_FILE, (chunk + 1) * CITIES_PER_FILE).map(([fr, en, slug, pop]) => ({
    fr: locationPath("fr", fr, slug),
    en: locationPath("en", en, slug),
    priority: pop >= 100000 ? 0.6 : pop >= 10000 ? 0.5 : 0.4,
    changefreq: "monthly",
  }));
}

export async function neighborhoodEntries(): Promise<Entry[]> {
  const { neighborhoods } = await locations.sitemap();
  return neighborhoods.map(([fr, en, city, hood]) => ({
    fr: locationPath("fr", fr, city, hood),
    en: locationPath("en", en, city, hood),
    priority: 0.4,
    changefreq: "monthly",
  }));
}

export async function sitemapNames() {
  const { cities } = await locations.sitemap();
  const chunks = Math.ceil(cities.length / CITIES_PER_FILE);
  return ["pages.xml", ...Array.from({ length: chunks }, (_, i) => `cities-${i}.xml`), "neighborhoods.xml"];
}
