"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ProductWizard } from "@/components/admin/ProductWizard";
import { PageHeader, Skeleton, Toggle, useToast } from "@/components/admin/ui";
import { ProductImage } from "@/components/shop/ProductImage";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { errorMessages } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { AdminProduct, Paginated } from "@/lib/types";

export default function Page() {
  return <Suspense><ProductsAdmin /></Suspense>;
}

function ProductsAdmin() {
  const { lang, t } = useI18n();
  const a = t.admin.products;
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const params = useSearchParams();
  const [data, setData] = useState<Paginated<AdminProduct> | null>(null);
  const [search, setSearch] = useState(params.get("search") ?? "");
  const page = Number(params.get("page") ?? 1);
  const lowStock = params.get("low_stock") === "true";

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params.toString());
    v ? next.set(k, v) : next.delete(k);
    if (k !== "page") next.delete("page");
    router.replace(`?${next}`);
  };

  // `?new=1` (ancienne adresse /products/new) ouvre directement la fenêtre de création.
  const creating = params.get("new") === "1";
  const setWizard = (open: boolean) => {
    const next = new URLSearchParams(params.toString());
    open ? next.set("new", "1") : next.delete("new");
    router.replace(`?${next}`, { scroll: false });
  };

  const load = useCallback(() => {
    const q = new URLSearchParams({ page: String(page), ordering: "-created_at" });
    if (params.get("search")) q.set("search", params.get("search")!);
    if (lowStock) q.set("low_stock", "true");
    adminFetch<Paginated<AdminProduct>>(`/admin/products/?${q}`).then(setData);
  }, [page, params, lowStock]);

  useEffect(load, [load]);

  const patch = async (p: AdminProduct, body: Partial<AdminProduct>) => {
    setData((d) => d && { ...d, results: d.results.map((x) => (x.id === p.id ? { ...x, ...body } : x)) });
    await adminFetch(`/admin/products/${p.id}/`, { method: "PATCH", body: JSON.stringify(body) });
  };

  const remove = async (p: AdminProduct) => {
    if (!(await confirm({ title: a.confirmDelete, item: `${p.name} · ${p.sku}`, message: t.confirm.irreversible }))) return;
    try {
      await adminFetch(`/admin/products/${p.id}/`, { method: "DELETE" });
      toast(`${p.sku} ✓`);
      load();
    } catch (err) {
      toast(errorMessages(err)[0] ?? t.common.error, "error");
    }
  };

  const pages = data ? Math.max(1, Math.ceil(data.count / 24)) : 1;

  return (
    <>
      <PageHeader
        title={a.title}
        subtitle={data ? t.catalog.results(data.count) : undefined}
        actions={<button type="button" onClick={() => setWizard(true)} className="btn-primary"><Plus className="size-4" /> {a.new}</button>}
      />

      {creating && <ProductWizard onSaved={load} onClose={() => setWizard(false)} />}

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-zinc-100 p-4">
          <form className="relative min-w-60 flex-1" onSubmit={(e) => { e.preventDefault(); setParam("search", search || null); }}>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
            <input className="input pl-10" placeholder={a.searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <button
            onClick={() => setParam("low_stock", lowStock ? null : "true")}
            className={clsx("btn border", lowStock ? "border-amber-300 bg-amber-50 text-amber-800" : "border-zinc-300 bg-white text-zinc-700")}
          >
            {a.lowStockOnly}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs font-semibold tracking-wide text-zinc-500 uppercase">
              <tr>
                <th className="px-5 py-3">{a.columns.product}</th>
                <th className="px-5 py-3">{a.columns.category}</th>
                <th className="px-5 py-3 text-right">{a.columns.price}</th>
                <th className="px-5 py-3 text-right">{a.columns.stock}</th>
                <th className="px-5 py-3">{a.columns.status}</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {!data &&
                [0, 1, 2, 3, 4].map((i) => (
                  <tr key={i}><td colSpan={6} className="px-5 py-3"><Skeleton className="h-10" /></td></tr>
                ))}
              {data?.results.length === 0 && (
                <tr><td colSpan={6} className="py-16 text-center text-zinc-500"><Package className="mx-auto mb-2 size-8 text-zinc-300" />{a.empty}</td></tr>
              )}
              {data?.results.map((p) => (
                <tr key={p.id} className="group hover:bg-zinc-50/70">
                  <td className="px-5 py-3">
                    <Link href={`/${lang}/admin/products/${p.id}`} className="flex items-center gap-3">
                      <span className="size-11 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-white">
                        <ProductImage src={p.images[0]?.image ?? null} alt={p.name} className="p-1" />
                      </span>
                      <span className="min-w-0">
                        <span className="block max-w-xs truncate font-medium group-hover:text-brand-700">{p.name}</span>
                        <span className="font-mono text-xs text-zinc-500">{p.sku}{p.brand_name && ` · ${p.brand_name}`}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-5 py-3 text-zinc-600">{p.category_name}</td>
                  <td className="px-5 py-3 text-right font-semibold">{formatPrice(p.price, lang)}</td>
                  <td className="px-5 py-3 text-right">
                    <span className={clsx("badge tabular-nums", p.stock === 0 ? "bg-brand-50 text-brand-700" : p.is_low_stock ? "bg-amber-50 text-amber-700" : "bg-zinc-100 text-zinc-700")}>
                      {p.stock}
                    </span>
                  </td>
                  <td className="px-5 py-3"><Toggle checked={p.is_active} onChange={(v) => patch(p, { is_active: v })} label={p.is_active ? a.online : a.offline} /></td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1 opacity-60 transition group-hover:opacity-100">
                      <Link href={`/${lang}/admin/products/${p.id}`} className="rounded-lg p-2 hover:bg-zinc-200" title={t.common.edit}><Pencil className="size-4" /></Link>
                      <button onClick={() => remove(p)} className="rounded-lg p-2 hover:bg-brand-50 hover:text-brand-600" title={t.common.delete}><Trash2 className="size-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-100 px-5 py-3 text-sm">
            <span className="text-zinc-500">{t.catalog.page(page, pages)}</span>
            <div className="flex gap-2">
              <button className="btn-outline px-2.5 py-1.5" disabled={page <= 1} onClick={() => setParam("page", String(page - 1))}><ChevronLeft className="size-4" /></button>
              <button className="btn-outline px-2.5 py-1.5" disabled={page >= pages} onClick={() => setParam("page", String(page + 1))}><ChevronRight className="size-4" /></button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
