"use client";

import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductImage } from "@/components/shop/ProductImage";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useI18n } from "@/i18n/I18nProvider";
import { formatPrice } from "@/lib/format";
import { cartSubtotal, FREE_SHIPPING_THRESHOLD, useCart } from "@/store/cart";

export default function CartPage() {
  const { lang, t } = useI18n();
  const { items, setQuantity, remove } = useCart();
  const confirm = useConfirm();
  const askRemove = async (id: number, name: string) => {
    if (await confirm({ title: t.confirm.removeFromCart, item: name, confirmLabel: t.confirm.yesRemove })) remove(id);
  };
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="container-page py-20 text-zinc-400">{t.common.loading}</div>;

  const subtotal = cartSubtotal(items);
  const left = FREE_SHIPPING_THRESHOLD - subtotal;

  if (items.length === 0) {
    return (
      <div className="container-page flex flex-col items-center py-28 text-center">
        <span className="grid size-20 place-items-center rounded-full bg-zinc-100"><ShoppingBag className="size-9 text-zinc-400" /></span>
        <h1 className="mt-6 font-display text-3xl font-bold">{t.cart.title}</h1>
        <p className="mt-2 text-zinc-500">{t.cart.empty}</p>
        <Link href={`/${lang}/products`} className="btn-primary mt-8">{t.cart.continue}</Link>
      </div>
    );
  }

  return (
    <div className="container-page py-10">
      <h1 className="font-display text-4xl font-bold tracking-tight">{t.cart.title}</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <ul className="card divide-y divide-zinc-100">
          {items.map((i) => (
            <li key={i.id} className="flex gap-4 p-4 sm:p-5">
              <Link href={`/${lang}/products/${i.slug}`} className="size-24 shrink-0 overflow-hidden rounded-xl border border-zinc-100">
                <ProductImage src={i.image} alt={i.name} className="p-2" />
              </Link>
              <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
                <div className="flex-1">
                  <Link href={`/${lang}/products/${i.slug}`} className="font-semibold hover:text-brand-700">{i.name}</Link>
                  <p className="mt-0.5 font-mono text-xs text-zinc-500">{i.sku}</p>
                  <p className="mt-1 text-sm text-zinc-600">{formatPrice(i.price, lang)}</p>
                </div>
                <div className="flex items-center rounded-xl border border-zinc-300 self-start sm:self-auto">
                  <button className="grid size-9 place-items-center disabled:opacity-30" onClick={() => setQuantity(i.id, i.quantity - 1)} disabled={i.quantity <= 1}><Minus className="size-3.5" /></button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums">{i.quantity}</span>
                  <button className="grid size-9 place-items-center disabled:opacity-30" onClick={() => setQuantity(i.id, i.quantity + 1)} disabled={i.quantity >= i.stock}><Plus className="size-3.5" /></button>
                </div>
                <p className="w-24 font-semibold sm:text-right">{formatPrice(Number(i.price) * i.quantity, lang)}</p>
                <button onClick={() => askRemove(i.id, i.name)} className="self-start text-zinc-400 hover:text-brand-600 sm:self-auto" aria-label={t.cart.remove}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>

        <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-32">
          <div className="rounded-xl bg-zinc-50 p-3.5 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <Truck className="size-4 text-brand-600" />
              {left > 0 ? t.cart.freeShippingLeft(formatPrice(left, lang)) : t.cart.freeShippingReached}
            </p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-zinc-200">
              <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-600 transition-all" style={{ width: `${Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100)}%` }} />
            </div>
          </div>
          <Row label={t.cart.subtotal} value={formatPrice(subtotal, lang)} />
          <Row label={t.cart.shipping} value={left <= 0 ? t.cart.shippingFree : t.cart.shippingCalc} muted />
          <Row label={t.cart.taxes} value={t.cart.shippingCalc} muted />
          <div className="border-t border-zinc-200 pt-4">
            <Link href={`/${lang}/checkout`} className="btn-primary h-12 w-full text-base">
              {t.cart.checkout} <ArrowRight className="size-4" />
            </Link>
            <Link href={`/${lang}/products`} className="btn-ghost mt-2 w-full">{t.cart.continue}</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-zinc-500">{label}</span>
      <span className={muted ? "text-zinc-500" : "font-semibold"}>{value}</span>
    </div>
  );
}
