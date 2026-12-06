import { ArrowRight, BadgeCheck, Headset, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/shop/ProductCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import type { Metadata } from "next";
import { shop } from "@/lib/api";
import { alternatesFor } from "@/lib/locations";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { alternates: alternatesFor({ fr: "/fr", en: "/en" }, lang) };
}

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);

  const [categories, systems, featured] = await Promise.all([
    shop.categories(lang).catch(() => []),
    shop.systems().catch(() => []),
    shop.products(lang, { featured: "true", page_size: "8" }).catch(() => ({ results: [], count: 0 })),
  ]);
  const totalProducts = categories.reduce((n, c) => n + (c.product_count ?? 0), 0);
  const trustIcons = [BadgeCheck, Truck, Headset, ShieldCheck];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
        <div className="absolute -top-40 -right-40 size-[36rem] rounded-full bg-brand-600/30 blur-3xl" />
        <div className="absolute -bottom-48 left-1/4 size-96 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="container-page relative grid gap-12 py-20 lg:grid-cols-[1.2fr_1fr] lg:py-28">
          <div>
            <span className="badge bg-white/10 py-1 text-brand-200 ring-1 ring-white/15">
              <BadgeCheck className="size-3.5" /> {t.home.badge}
            </span>
            <h1 className="mt-6 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl lg:text-6xl">
              {t.home.title}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">{t.home.subtitle}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={`/${lang}/products`} className="btn-primary h-12 px-6 text-base">
                {t.home.ctaShop} <ArrowRight className="size-4" />
              </Link>
              <a href="#systems" className="btn h-12 border border-white/15 px-6 text-base text-white hover:bg-white/10">
                {t.home.ctaSystems}
              </a>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
              {[
                [totalProducts || "—", t.home.statProducts],
                ["24 h", t.home.statShipping],
                [systems.length || "—", t.home.statSystems],
              ].map(([v, l]) => (
                <div key={String(l)}>
                  <dt className="font-display text-3xl font-bold text-white">{v}</dt>
                  <dd className="mt-1 text-sm text-zinc-500">{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative hidden lg:block">
            <div className="grid grid-cols-2 gap-4">
              {categories.slice(0, 4).map((c, i) => (
                <Link
                  key={c.id}
                  href={`/${lang}/products?category=${c.slug}`}
                  className={`group rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur transition hover:border-brand-500/50 hover:bg-white/[0.08] ${i % 2 ? "translate-y-8" : ""}`}
                >
                  <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-900/50">
                    <CategoryIcon name={c.icon} className="size-6" />
                  </span>
                  <p className="mt-8 font-semibold">{c.name}</p>
                  <p className="mt-1 text-sm text-zinc-500">
                    {c.product_count} {t.home.products}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CONFIANCE */}
      <section className="border-b border-zinc-200 bg-white">
        <div className="container-page grid grid-cols-2 gap-6 py-8 lg:grid-cols-4">
          {t.home.trust.map((item, i) => {
            const Icon = trustIcons[i];
            return (
              <div key={item.title} className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* CATÉGORIES */}
      <section id="categories" className="container-page scroll-mt-28 pt-20">
        <SectionHeader title={t.home.categoriesTitle} subtitle={t.home.categoriesSubtitle} href={`/${lang}/products`} cta={t.home.viewAll} />
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {categories.map((c) => (
            <Link key={c.id} href={`/${lang}/products?category=${c.slug}`} className="group card flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5">
              <span className="grid size-12 place-items-center rounded-2xl bg-zinc-100 text-zinc-700 transition group-hover:bg-brand-600 group-hover:text-white">
                <CategoryIcon name={c.icon} className="size-6" />
              </span>
              <p className="mt-5 font-semibold">{c.name}</p>
              <p className="mt-1 line-clamp-2 text-sm text-zinc-500">{c.description}</p>
              <p className="mt-auto pt-4 text-xs font-semibold text-brand-600">
                {c.product_count} {t.home.products} →
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* VEDETTES */}
      {featured.results.length > 0 && (
        <section className="container-page pt-20">
          <SectionHeader title={t.home.featuredTitle} subtitle={t.home.featuredSubtitle} href={`/${lang}/products?featured=true`} cta={t.home.viewAll} />
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {featured.results.slice(0, 8).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* SYSTÈMES */}
      <section id="systems" className="container-page scroll-mt-28 pt-20">
        <SectionHeader title={t.home.systemsTitle} subtitle={t.home.systemsSubtitle} />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {systems.map((s) => (
            <Link key={s.id} href={`/${lang}/products?system=${s.slug}`} className="group card flex items-center justify-between gap-4 p-5 transition hover:border-zinc-900">
              <div>
                <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">{s.brand_name}</p>
                <p className="mt-1 font-display text-lg font-bold">{s.name}</p>
                <p className="mt-0.5 text-sm text-zinc-500">{s.product_count} {t.home.products}</p>
              </div>
              <span className="grid size-10 place-items-center rounded-full bg-zinc-100 transition group-hover:bg-zinc-900 group-hover:text-white">
                <ArrowRight className="size-4" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container-page pt-20">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 px-8 py-12 text-white md:px-14">
          <div className="bg-grid absolute inset-0 opacity-50" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="font-display text-3xl font-bold">{t.home.ctaBandTitle}</h2>
              <p className="mt-2 max-w-xl text-brand-100">{t.home.ctaBandText}</p>
            </div>
            <a href="mailto:info@firepieces.ca" className="btn h-12 bg-white px-6 text-brand-700 hover:bg-brand-50">
              {t.home.ctaBandButton}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}

function SectionHeader({ title, subtitle, href, cta }: { title: string; subtitle: string; href?: string; cta?: string }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-3xl font-bold tracking-tight">{title}</h2>
        <p className="mt-2 text-zinc-500">{subtitle}</p>
      </div>
      {href && (
        <Link href={href} className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700 sm:flex">
          {cta} <ArrowRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
