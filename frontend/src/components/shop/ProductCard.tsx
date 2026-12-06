"use client";

import clsx from "clsx";
import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { formatPrice } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";
import { useCart } from "@/store/cart";
import { ProductImage } from "./ProductImage";
import { StockBadge } from "./StockBadge";

export function ProductCard({ product: p }: { product: ProductSummary }) {
  const { lang, t } = useI18n();
  const add = useCart((s) => s.add);
  const [added, setAdded] = useState(false);
  const [view, setView] = useState(0);
  const touchX = useRef<number | null>(null);
  const href = `/${lang}/products/${p.slug}`;
  const onSale = p.compare_at_price && Number(p.compare_at_price) > Number(p.price);
  const views = p.gallery ?? [];
  const n = views.length;
  const current = views[view];

  const quickAdd = () => {
    add({ id: p.id, slug: p.slug, name: p.name, sku: p.sku, price: p.price, image: p.image, stock: p.stock });
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const step = (e: React.MouseEvent, d: number) => {
    e.preventDefault();
    e.stopPropagation();
    setView((v) => (v + d + n) % n);
  };

  return (
    <article className="group card relative flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-zinc-900/5">
      <Link
        href={href}
        className="relative aspect-square overflow-hidden bg-white"
        // Survol : la position de la souris choisit la face affichée (avant, dessus, dessous…)
        onMouseMove={(e) => {
          if (n < 2) return;
          const r = e.currentTarget.getBoundingClientRect();
          setView(Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)));
        }}
        onMouseLeave={() => setView(0)}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null || n < 2) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 30) setView((v) => (v + (dx < 0 ? 1 : -1) + n) % n);
          touchX.current = null;
        }}
      >
        {n === 0 ? (
          <ProductImage src={null} alt={p.name} icon={p.category.icon} className="transition duration-500 group-hover:scale-105" />
        ) : (
          views.map((v, i) => (
            // Toutes les faces sont chargées et superposées : le changement est instantané
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={v.id}
              src={v.image}
              alt={v.alt ? `${p.name} — ${v.alt}` : p.name}
              loading={i === 0 ? "eager" : "lazy"}
              className={clsx("absolute inset-0 h-full w-full object-contain p-6 transition-opacity duration-200", i === view ? "opacity-100" : "opacity-0")}
            />
          ))
        )}

        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {onSale && <span className="badge bg-brand-600 text-white">{t.product.sale}</span>}
          {p.is_featured && <span className="badge bg-zinc-900 text-white">{t.product.featured}</span>}
        </div>

        {n > 1 && (
          <>
            {current?.alt && (
              <span className="badge absolute top-3 right-3 bg-zinc-900/80 text-white opacity-0 backdrop-blur transition group-hover:opacity-100">
                {current.alt}
              </span>
            )}
            <button onClick={(e) => step(e, -1)} aria-label={t.product.previousPhoto} className="absolute top-1/2 left-2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-zinc-700 opacity-0 shadow-sm transition group-hover:opacity-100 hover:bg-zinc-900 hover:text-white">
              <ChevronLeft className="size-4" />
            </button>
            <button onClick={(e) => step(e, 1)} aria-label={t.product.nextPhoto} className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-zinc-700 opacity-0 shadow-sm transition group-hover:opacity-100 hover:bg-zinc-900 hover:text-white">
              <ChevronRight className="size-4" />
            </button>
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-label={t.product.viewOf(view + 1, n)}>
              {views.map((v, i) => (
                <span key={v.id} className={clsx("h-1.5 rounded-full transition-all", i === view ? "w-5 bg-brand-600" : "w-1.5 bg-zinc-300")} />
              ))}
            </div>
          </>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-2 border-t border-zinc-100 p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
          <span className="font-semibold tracking-wide text-brand-700 uppercase">{p.brand?.name}</span>
          <span className="font-mono">{p.sku}</span>
        </div>
        <Link href={href} className="line-clamp-2 font-semibold leading-snug text-zinc-900 hover:text-brand-700">
          {p.name}
        </Link>
        <StockBadge stock={p.stock} className="self-start" />
        <div className="mt-auto flex items-end justify-between pt-2">
          <div>
            <p className="text-lg font-bold text-zinc-900">{formatPrice(p.price, lang)}</p>
            {onSale && <p className="text-xs text-zinc-400 line-through">{formatPrice(p.compare_at_price, lang)}</p>}
          </div>
          <button
            onClick={quickAdd}
            disabled={!p.in_stock}
            aria-label={t.product.addToCart}
            className="grid size-10 place-items-center rounded-xl bg-zinc-900 text-white transition hover:bg-brand-600 disabled:bg-zinc-200 disabled:text-zinc-400"
          >
            {added ? <Check className="size-4" /> : <Plus className="size-4" />}
          </button>
        </div>
      </div>
    </article>
  );
}
