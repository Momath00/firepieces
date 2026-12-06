import { ShieldCheck, Truck } from "lucide-react";
import type { Metadata } from "next";
import { alternatesFor } from "@/lib/locations";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/shop/AddToCart";
import { ProductCard } from "@/components/shop/ProductCard";
import { ProductGallery } from "@/components/shop/ProductGallery";
import { StockBadge } from "@/components/shop/StockBadge";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { ApiError, shop } from "@/lib/api";
import { formatPrice } from "@/lib/format";

type Props = { params: Promise<{ lang: string; slug: string }> };

async function load(lang: "fr" | "en", slug: string) {
  try {
    return await shop.product(lang, slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const p = await load(lang, slug);
  const image = p.images?.[0]?.image;
  return {
    title: p.name,
    description: p.short_description,
    alternates: alternatesFor({ fr: `/fr/products/${slug}`, en: `/en/products/${slug}` }, lang),
    openGraph: { title: p.name, description: p.short_description, images: image ? [image] : undefined, locale: lang === "fr" ? "fr_CA" : "en_CA" },
  };
}

export default async function ProductPage({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const [p, related] = await Promise.all([load(lang, slug), shop.related(lang, slug).catch(() => [])]);
  const onSale = p.compare_at_price && Number(p.compare_at_price) > Number(p.price);
  const specs = Object.entries(p.specs ?? {});

  return (
    <div className="container-page py-10">
      <nav className="text-sm text-zinc-500">
        <Link href={`/${lang}`} className="hover:text-zinc-900">{t.nav.home}</Link> /{" "}
        <Link href={`/${lang}/products`} className="hover:text-zinc-900">{t.catalog.title}</Link> /{" "}
        <Link href={`/${lang}/products?category=${p.category.slug}`} className="hover:text-zinc-900">{p.category.name}</Link>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <ProductGallery images={p.images} alt={p.name} icon={p.category.icon} />

        <div>
          {p.brand && <p className="text-sm font-bold tracking-wider text-brand-600 uppercase">{p.brand.name}</p>}
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">{p.name}</h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-500">
            <span>{t.product.sku} : <span className="font-mono text-zinc-800">{p.sku}</span></span>
            {p.mpn && <span>{t.product.mpn} : <span className="font-mono text-zinc-800">{p.mpn}</span></span>}
            {p.pack_size > 1 && <span className="font-medium text-zinc-800">{t.product.pack(p.pack_size)}</span>}
          </div>

          <div className="mt-6 flex items-baseline gap-3">
            <span className="font-display text-4xl font-bold">{formatPrice(p.price, lang)}</span>
            {onSale && <span className="text-lg text-zinc-400 line-through">{formatPrice(p.compare_at_price, lang)}</span>}
            <span className="text-sm text-zinc-500">{t.common.currency}</span>
          </div>
          <StockBadge stock={p.stock} className="mt-3" />

          {p.short_description && <p className="mt-6 leading-relaxed text-zinc-600">{p.short_description}</p>}

          <div className="mt-8">
            <AddToCart product={p} />
          </div>

          <div className="mt-6 grid gap-3 rounded-2xl bg-zinc-100/70 p-4 text-sm text-zinc-600 sm:grid-cols-2">
            <p className="flex items-center gap-2"><Truck className="size-4 text-brand-600" /> {t.product.shippingNote}</p>
            <p className="flex items-center gap-2"><ShieldCheck className="size-4 text-brand-600" /> UL 300 / ULC</p>
          </div>

          {p.systems.length > 0 && (
            <div className="mt-8">
              <h2 className="text-xs font-bold tracking-wider text-zinc-900 uppercase">{t.product.compatible}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {p.systems.map((s) => (
                  <Link key={s.id} href={`/${lang}/products?system=${s.slug}`} className="badge border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:border-zinc-900">
                    {s.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {specs.length > 0 && (
            <div className="mt-8">
              <h2 className="text-xs font-bold tracking-wider text-zinc-900 uppercase">{t.product.specs}</h2>
              <dl className="card mt-3 divide-y divide-zinc-100 overflow-hidden">
                {specs.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[40%_1fr] gap-4 px-4 py-3 text-sm">
                    <dt className="text-zinc-500">{k}</dt>
                    <dd className="font-medium text-zinc-900">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {p.description && (
            <div className="mt-8">
              <h2 className="text-xs font-bold tracking-wider text-zinc-900 uppercase">{t.product.description}</h2>
              <div className="mt-3 space-y-3 leading-relaxed whitespace-pre-line text-zinc-600">{p.description}</div>
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="font-display text-2xl font-bold">{t.product.related}</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((r) => (
              <ProductCard key={r.id} product={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
