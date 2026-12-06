"use client";

import clsx from "clsx";
import { useI18n } from "@/i18n/I18nProvider";

export function StockBadge({ stock, className }: { stock: number; className?: string }) {
  const { t } = useI18n();
  const [style, label] =
    stock <= 0
      ? ["bg-zinc-100 text-zinc-500", t.product.outOfStock]
      : stock <= 5
        ? ["bg-amber-50 text-amber-700 ring-1 ring-amber-200", t.product.lowStock(stock)]
        : ["bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200", t.product.inStock(stock)];
  return (
    <span className={clsx("badge", style, className)}>
      <span className={clsx("size-1.5 rounded-full", stock <= 0 ? "bg-zinc-400" : stock <= 5 ? "bg-amber-500" : "bg-emerald-500")} />
      {label}
    </span>
  );
}
