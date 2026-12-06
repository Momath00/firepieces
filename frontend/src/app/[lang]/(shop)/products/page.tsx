import { ChevronLeft, ChevronRight, PackageSearch } from "lucide-react";
import type { Metadata } from "next";
import { alternatesFor } from "@/lib/locations";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogFilters } from "@/components/shop/CatalogFilters";
import { ProductCard } from "@/components/shop/ProductCard";
import { SortSelect } from "@/components/shop/SortSelect";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { shop } from "@/lib/api";

const PAGE_SIZE = 12;
const KEYS = ["search", "category", "brand", "system", "min_price", "max_price", "in_stock", "featured", "ordering", "page"];

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang)
    ? { title: getDictionary(lang).catalog.title, alternates: alternatesFor({ fr: "/fr/products", en: "/en/products" }, lang) }
    : {};
}

export default async function ProductsPage({ params, searchParams }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const raw = await searchParams;
  const query: Record<string, string> = {};
  for (const k of KEYS) {
    const v = raw[k];
    if (typeof v === "string" && v) query[k] = v;
  }

  const [categories, brands, systems, data] = await Promise.all([
    shop.categories(lang),
    shop.brands(),
    shop.systems(),
    shop.products(lang, { ...query, page_size: String(PAGE_SIZE) }),
  ]);

  const page = Number(query.page ?? 1);
  const pages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));
  const pageHref = (p: number) => {
    const s = new URLSearchParams({ ...query, page: String(p) });
    return `/${lang}/products?${s}`;
  };
  const currentCategory = categories.find((c) => c.slug === query.category);

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <nav className="text-sm text-zinc-500">
          <Link href={`/${lang}`} className="hover:text-zinc-900">{t.nav.home}</Link> / <span className="text-zinc-900">{t.catalog.title}</span>
        </nav>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
          {query.search ? t.catalog.searchFor(query.search) : (currentCategory?.name ?? t.catalog.title)}
        </h1>
        {currentCategory?.description && <p className="mt-2 max-w-2xl text-zinc-500">{currentCategory.description}</p>}
      </div>

      <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
        <aside className="lg:sticky lg:top-32 lg:self-start">
          <Suspense>
            <CatalogFilters categories={categories} brands={brands} systems={systems} />
          </Suspense>
        </aside>

        <section>
          <div className="mb-5 flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-zinc-500">{t.catalog.results(data.count)}</p>
            <Suspense>
              <SortSelect />
            </Suspense>
          </div>

          {data.results.length === 0 ? (
            <div className="card flex flex-col items-center gap-3 px-6 py-20 text-center">
              <PackageSearch className="size-12 text-zinc-300" />
              <p className="text-zinc-500">{t.catalog.empty}</p>
              <Link href={`/${lang}/products`} className="btn-outline mt-2">{t.catalog.reset}</Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {data.results.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}

          {pages > 1 && (
            <nav className="mt-10 flex items-center justify-center gap-3">
              {page > 1 ? (
                <Link href={pageHref(page - 1)} className="btn-outline"><ChevronLeft className="size-4" /> {t.catalog.previous}</Link>
              ) : <span />}
              <span className="text-sm text-zinc-500">{t.catalog.page(page, pages)}</span>
              {page < pages && (
                <Link href={pageHref(page + 1)} className="btn-outline">{t.catalog.next} <ChevronRight className="size-4" /></Link>
              )}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
