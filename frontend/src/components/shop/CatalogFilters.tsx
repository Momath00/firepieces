"use client";

import clsx from "clsx";
import { SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { useI18n } from "@/i18n/I18nProvider";
import type { Brand, Category, System } from "@/lib/types";

type Props = { categories: Category[]; brands: Brand[]; systems: System[] };

export function CatalogFilters({ categories, brands, systems }: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [min, setMin] = useState(params.get("min_price") ?? "");
  const [max, setMax] = useState(params.get("max_price") ?? "");

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
    next.delete("page");
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const toggleCsv = (key: string, slug: string) => {
    const current = new Set((params.get(key) ?? "").split(",").filter(Boolean));
    current.has(slug) ? current.delete(slug) : current.add(slug);
    update({ [key]: [...current].join(",") || null });
  };

  const selected = (key: string, slug: string) => (params.get(key) ?? "").split(",").includes(slug);
  const hasFilters = ["category", "brand", "system", "min_price", "max_price", "in_stock"].some((k) => params.get(k));

  const content = (
    <div className="space-y-7">
      <Section title={t.catalog.category}>
        <div className="space-y-0.5">
          {categories.map((c) => {
            const active = params.get("category") === c.slug;
            return (
              <button
                key={c.id}
                onClick={() => update({ category: active ? null : c.slug })}
                className={clsx(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition",
                  active ? "bg-brand-50 font-semibold text-brand-700" : "text-zinc-600 hover:bg-zinc-100",
                )}
              >
                <CategoryIcon name={c.icon} className="size-4 shrink-0" />
                <span className="flex-1">{c.name}</span>
                <span className="text-xs text-zinc-400">{c.product_count}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title={t.catalog.system}>
        <CheckList items={systems} isChecked={(s) => selected("system", s)} onToggle={(s) => toggleCsv("system", s)} />
      </Section>

      <Section title={t.catalog.brand}>
        <CheckList items={brands} isChecked={(s) => selected("brand", s)} onToggle={(s) => toggleCsv("brand", s)} />
      </Section>

      <Section title={t.catalog.price}>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update({ min_price: min || null, max_price: max || null });
          }}
        >
          <input className="input px-2.5 py-2" inputMode="decimal" placeholder={t.catalog.min} value={min} onChange={(e) => setMin(e.target.value)} />
          <span className="text-zinc-400">–</span>
          <input className="input px-2.5 py-2" inputMode="decimal" placeholder={t.catalog.max} value={max} onChange={(e) => setMax(e.target.value)} />
          <button className="btn-dark px-3 py-2">OK</button>
        </form>
      </Section>

      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-white px-3.5 py-3 text-sm font-medium">
        {t.catalog.inStockOnly}
        <input
          type="checkbox"
          className="size-4 accent-brand-600"
          checked={params.get("in_stock") === "true"}
          onChange={(e) => update({ in_stock: e.target.checked ? "true" : null })}
        />
      </label>

      {hasFilters && (
        <button
          className="btn-outline w-full"
          onClick={() => {
            setMin("");
            setMax("");
            const q = params.get("search");
            router.push(`${pathname}${q ? `?search=${encodeURIComponent(q)}` : ""}`);
          }}
        >
          <X className="size-4" /> {t.catalog.reset}
        </button>
      )}
    </div>
  );

  return (
    <>
      <button className="btn-outline w-full lg:hidden" onClick={() => setOpen(!open)}>
        <SlidersHorizontal className="size-4" /> {t.catalog.filters}
      </button>
      <div className={clsx("lg:block", open ? "block" : "hidden")}>{content}</div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-3 text-xs font-bold tracking-wider text-zinc-900 uppercase">{title}</h3>
      {children}
    </div>
  );
}

function CheckList({
  items, isChecked, onToggle,
}: { items: { id: number; name: string; slug: string; product_count?: number }[]; isChecked: (s: string) => boolean; onToggle: (s: string) => void }) {
  return (
    <div className="space-y-1">
      {items.map((i) => (
        <label key={i.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100">
          <input type="checkbox" className="size-4 rounded accent-brand-600" checked={isChecked(i.slug)} onChange={() => onToggle(i.slug)} />
          <span className="flex-1">{i.name}</span>
          <span className="text-xs text-zinc-400">{i.product_count}</span>
        </label>
      ))}
    </div>
  );
}
