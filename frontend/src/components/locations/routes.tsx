/**
 * Pages locales SEO : /fr/livraison/[province]/[ville] et /en/delivery/[province]/[city].
 * Chaque page est générée à la demande puis mise en cache (ISR, 24 h).
 */
import { ArrowRight, Clock, Gift, MapPin, Navigation, Truck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/shop/ProductCard";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { ApiError, shop } from "@/lib/api";
import { formatNumber, formatPrice } from "@/lib/format";
import {
  alternatesFor, inProvince, locationPath, locations, provinceName, provinceSlug,
  type CityDetail, type ProvinceInfo,
} from "@/lib/locations";
import { absolute } from "@/lib/site";
import { CitySearch } from "./CitySearch";
import { Breadcrumbs, JsonLd } from "./ui";

type Params<T = object> = { params: Promise<{ lang: string } & T> };

function checkLang(lang: string, expected: Locale): Locale {
  if (!isLocale(lang) || lang !== expected) notFound();
  return lang;
}

async function orNotFound<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

const bothPaths = (fr: [string?, string?], en: [string?, string?]) => ({
  fr: locationPath("fr", ...fr),
  en: locationPath("en", ...en),
});

/* ------------------------------------------------------------------ Canada */
export function hub(expected: Locale) {
  async function generateMetadata({ params }: Params): Promise<Metadata> {
    const lang = checkLang((await params).lang, expected);
    const t = getDictionary(lang).locations;
    return {
      title: t.hubMetaTitle,
      description: t.hubMetaDescription,
      alternates: alternatesFor(bothPaths([], []), lang),
    };
  }

  async function Page({ params }: Params) {
    const lang = checkLang((await params).lang, expected);
    const t = getDictionary(lang);
    const l = t.locations;
    const provinces = await locations.provinces();
    const total = provinces.reduce((n, p) => n + p.city_count, 0);
    return (
      <div className="container-page py-10">
        <Breadcrumbs items={[{ label: l.breadcrumbHome, href: `/${lang}` }, { label: l.navLabel, href: locationPath(lang) }]} />
        <header className="mt-6 max-w-3xl">
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{l.hubTitle}</h1>
          <p className="mt-4 text-lg text-zinc-500">{l.hubSubtitle(formatNumber(total, lang), "2 000+")}</p>
        </header>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {provinces.map((p) => (
            <article key={p.code} className="card group flex flex-col p-6 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    <Link href={locationPath(lang, provinceSlug(p, lang))} className="after:absolute after:inset-0 hover:text-brand-600">{provinceName(p, lang)}</Link>
                  </h2>
                  <p className="mt-1 text-sm text-zinc-500">{l.citiesCount(p.city_count)}</p>
                </div>
                <span className="badge bg-zinc-100 font-mono text-zinc-600">{p.code}</span>
              </div>
              <p className="mt-4 flex items-center gap-2 text-sm text-zinc-600"><Truck className="size-4 text-brand-600" /> {l.deliveryDays(p.delivery_min, p.delivery_max)}</p>
              <ul className="relative z-10 mt-4 flex flex-wrap gap-1.5">
                {p.top_cities.map((c) => (
                  <li key={c.slug}>
                    <Link href={locationPath(lang, provinceSlug(p, lang), c.slug)} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-700 hover:bg-brand-50 hover:text-brand-700">{c.name}</Link>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    );
  }

  return { Page, generateMetadata };
}

/* -------------------------------------------------------------- Province */
export function province(expected: Locale) {
  async function generateMetadata({ params }: Params<{ province: string }>): Promise<Metadata> {
    const { lang: raw, province: key } = await params;
    const lang = checkLang(raw, expected);
    const t = getDictionary(lang).locations;
    const p = await orNotFound(locations.province(key));
    const where = inProvince(p, lang);
    return {
      title: t.provinceTitle(where),
      description: t.provinceMetaDescription(where, p.cities.length),
      alternates: alternatesFor(bothPaths([p.slug_fr], [p.slug_en]), lang),
    };
  }

  async function Page({ params }: Params<{ province: string }>) {
    const { lang: raw, province: key } = await params;
    const lang = checkLang(raw, expected);
    const l = getDictionary(lang).locations;
    const p = await orNotFound(locations.province(key));
    if (key !== provinceSlug(p, lang)) notFound(); // une seule URL par langue
    const where = inProvince(p, lang);
    const base = locationPath(lang, provinceSlug(p, lang));
    const largest = [...p.cities].sort((a, b) => b.population - a.population).slice(0, 8);
    return (
      <div className="container-page py-10">
        <Breadcrumbs items={[
          { label: l.breadcrumbHome, href: `/${lang}` },
          { label: l.navLabel, href: locationPath(lang) },
          { label: provinceName(p, lang), href: base },
        ]} />
        <header className="mt-6 max-w-3xl">
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{l.provinceTitle(where)}</h1>
          <p className="mt-4 text-lg text-zinc-500">{l.provinceIntro(where, p.cities.length, p.delivery_min, p.delivery_max)}</p>
        </header>

        <section className="mt-10">
          <h2 className="text-sm font-semibold tracking-wider text-zinc-500 uppercase">{l.largestCities}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {largest.map((c) => (
              <Link key={c.slug} href={`${base}/${c.slug}`} className="card group flex items-center justify-between p-4 transition hover:border-brand-200 hover:shadow-md">
                <span>
                  <span className="block font-semibold group-hover:text-brand-600">{c.name}</span>
                  <span className="text-xs text-zinc-500">{formatNumber(c.population, lang)} hab.</span>
                </span>
                <ArrowRight className="size-4 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
              </Link>
            ))}
          </div>
        </section>

        <section className="card mt-10 p-6 sm:p-8">
          <h2 className="mb-6 font-display text-2xl font-bold">{l.allCitiesIn(where)}</h2>
          <CitySearch cities={p.cities} basePath={base} />
        </section>
      </div>
    );
  }

  return { Page, generateMetadata };
}

/* ------------------------------------------------------------------ Ville */
export function city(expected: Locale) {
  const load = (key: string, slug: string) => orNotFound(locations.city(key, slug));

  async function generateMetadata({ params }: Params<{ province: string; city: string }>): Promise<Metadata> {
    const { lang: raw, province: key, city: slug } = await params;
    const lang = checkLang(raw, expected);
    const t = getDictionary(lang).locations;
    const c = await load(key, slug);
    const prov = provinceName(c.province, lang);
    return {
      title: { absolute: t.cityMetaTitle(c.name, prov) },
      description: t.cityMetaDescription(c.name, prov, c.province.delivery_min, c.province.delivery_max),
      alternates: alternatesFor(bothPaths([c.province.slug_fr, c.slug], [c.province.slug_en, c.slug]), lang),
      openGraph: { title: t.cityMetaTitle(c.name, prov), locale: lang === "fr" ? "fr_CA" : "en_CA", type: "website" },
    };
  }

  async function Page({ params }: Params<{ province: string; city: string }>) {
    const { lang: raw, province: key, city: slug } = await params;
    const lang = checkLang(raw, expected);
    const t = getDictionary(lang);
    const l = t.locations;
    const c = await load(key, slug);
    if (key !== provinceSlug(c.province, lang)) notFound();
    const featured = await shop.products(lang, { featured: "true", page_size: "4" }).catch(() => ({ results: [] }));
    const p: ProvinceInfo = c.province;
    const where = inProvince(p, lang);
    const path = locationPath(lang, provinceSlug(p, lang), c.slug);
    const hoods = c.neighborhoods.map((n) => n.name);
    const faq = [
      [l.faq.q1(c.name), l.faq.a1(c.name, where)],
      [l.faq.q2(c.name), l.faq.a2(p.delivery_min, p.delivery_max)],
      [l.faq.q3, l.faq.a3],
      ...(hoods.length ? [[l.faq.q4(c.name), l.faq.a4(hoods.slice(0, 12).join(", "))]] : []),
    ];

    return (
      <div className="pb-16">
        <JsonLd data={localBusinessLd(c, lang, path)} />
        <JsonLd data={{
          "@context": "https://schema.org", "@type": "FAQPage",
          mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        }} />

        {/* En-tête */}
        <section className="relative overflow-hidden border-b border-zinc-200 bg-white">
          <div aria-hidden className="bg-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
          <div aria-hidden className="absolute -top-24 -right-24 size-96 rounded-full bg-brand-500/10 blur-3xl" />
          <div className="container-page relative py-10 sm:py-14">
            <Breadcrumbs items={[
              { label: l.breadcrumbHome, href: `/${lang}` },
              { label: l.navLabel, href: locationPath(lang) },
              { label: provinceName(p, lang), href: locationPath(lang, provinceSlug(p, lang)) },
              { label: c.name, href: path },
            ]} />
            <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700">
              <MapPin className="size-4" /> {c.name}, {provinceName(p, lang)}
            </p>
            <h1 className="mt-4 max-w-4xl font-display text-4xl font-bold tracking-tight sm:text-5xl">{l.cityTitle(c.name)}</h1>
            <p className="mt-5 max-w-3xl text-lg leading-relaxed text-zinc-600">{l.cityIntro(c.name, where, c.origin)}</p>

            <dl className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat icon={Clock} label={l.estimatedDelivery} value={l.deliveryDays(p.delivery_min, p.delivery_max)} />
              <Stat icon={Navigation} label={l.distance(c.origin)} value={c.distance_km < 40 ? l.local : l.km(c.distance_km)} />
              <Stat icon={Gift} label={l.freeShipping} value={l.freeShippingFrom(formatPrice(c.free_shipping_threshold, lang))} />
              <Stat icon={Users} label={l.population} value={formatNumber(c.population, lang)} hint={l.rank(c.rank_in_province, where)} />
            </dl>
          </div>
        </section>

        <div className="container-page space-y-14 pt-14">
          {featured.results.length > 0 && (
            <section>
              <h2 className="font-display text-2xl font-bold sm:text-3xl">{l.popularParts(c.name)}</h2>
              <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {featured.results.map((prod) => <ProductCard key={prod.id} product={prod} />)}
              </div>
            </section>
          )}

          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            {hoods.length > 0 ? (
              <section className="card p-6 sm:p-8">
                <h2 className="font-display text-2xl font-bold">{l.neighborhoodsTitle(c.name)}</h2>
                <p className="mt-2 text-zinc-500">{l.neighborhoodsText(c.name, hoods.length)}</p>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {hoods.map((h) => (
                    <li key={h} className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-700">{h}</li>
                  ))}
                </ul>
              </section>
            ) : <div className="hidden lg:block" />}

            <section className="card p-6 sm:p-8">
              <h2 className="font-display text-2xl font-bold">{l.nearbyTitle}</h2>
              <ul className="mt-5 divide-y divide-zinc-100">
                {c.nearby.map((n) => (
                  <li key={`${n.province}-${n.slug}`}>
                    <Link
                      href={locationPath(lang, lang === "fr" ? n.province_slug_fr : n.province_slug_en, n.slug)}
                      className="group flex items-center justify-between py-2.5 text-sm"
                    >
                      <span className="font-medium text-zinc-700 group-hover:text-brand-600">{n.name}{n.province !== p.code && <span className="ml-1.5 text-xs text-zinc-400">{n.province}</span>}</span>
                      <span className="text-zinc-400">{l.km(n.distance_km)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section>
            <h2 className="font-display text-2xl font-bold sm:text-3xl">{l.faqTitle}</h2>
            <div className="mt-6 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
              {faq.map(([q, a], i) => (
                <details key={q} className="group p-5 sm:p-6" open={i === 0}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {q}<span className="text-xl text-zinc-400 transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-zinc-600">{a}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="relative overflow-hidden rounded-3xl bg-ink px-6 py-12 text-center text-white sm:px-12">
            <div aria-hidden className="absolute -bottom-24 left-1/2 size-96 -translate-x-1/2 rounded-full bg-brand-600/40 blur-3xl" />
            <h2 className="relative font-display text-3xl font-bold">{l.ctaTitle}</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-zinc-400">{l.ctaText}</p>
            <Link href={`/${lang}/products`} className="btn-primary relative mt-8 h-12 px-6 text-base">{l.ctaButton} <ArrowRight className="size-4" /></Link>
          </section>
        </div>
      </div>
    );
  }

  return { Page, generateMetadata };
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Clock; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white/80 p-5 backdrop-blur">
      <Icon className="size-5 text-brand-600" />
      <dt className="mt-3 text-xs font-medium text-zinc-500">{label}</dt>
      <dd className="mt-1 font-display text-lg font-bold">{value}</dd>
      {hint && <dd className="text-xs text-zinc-500">{hint}</dd>}
    </div>
  );
}

function localBusinessLd(c: CityDetail, lang: Locale, path: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    name: "FirePieces",
    url: absolute(`/${lang}`),
    "@id": absolute(path),
    description: getDictionary(lang).locations.cityMetaDescription(c.name, provinceName(c.province, lang), c.province.delivery_min, c.province.delivery_max),
    areaServed: {
      "@type": "City",
      name: c.name,
      geo: { "@type": "GeoCoordinates", latitude: c.latitude, longitude: c.longitude },
      containedInPlace: { "@type": "AdministrativeArea", name: provinceName(c.province, lang) },
    },
  };
}
