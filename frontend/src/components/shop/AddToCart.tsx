"use client";

import { Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import type { ProductDetail } from "@/lib/types";
import { useCart } from "@/store/cart";

export function AddToCart({ product: p }: { product: ProductDetail }) {
  const { t } = useI18n();
  const add = useCart((s) => s.add);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const disabled = !p.in_stock;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center rounded-xl border border-zinc-300 bg-white" aria-label={t.product.quantity}>
        <button className="grid size-11 place-items-center text-zinc-600 hover:text-zinc-900 disabled:opacity-30" onClick={() => setQty(Math.max(1, qty - 1))} disabled={disabled || qty <= 1}>
          <Minus className="size-4" />
        </button>
        <span className="w-10 text-center font-semibold tabular-nums">{qty}</span>
        <button className="grid size-11 place-items-center text-zinc-600 hover:text-zinc-900 disabled:opacity-30" onClick={() => setQty(Math.min(p.stock, qty + 1))} disabled={disabled || qty >= p.stock}>
          <Plus className="size-4" />
        </button>
      </div>
      <button
        className="btn-primary h-11 flex-1 px-6 sm:flex-none"
        disabled={disabled}
        onClick={() => {
          add({ id: p.id, slug: p.slug, name: p.name, sku: p.sku, price: p.price, image: p.image, stock: p.stock }, qty);
          setAdded(true);
          setTimeout(() => setAdded(false), 1800);
        }}
      >
        {added ? <Check className="size-4" /> : <ShoppingCart className="size-4" />}
        {added ? t.product.added : disabled ? t.product.outOfStock : t.product.addToCart}
      </button>
    </div>
  );
}
