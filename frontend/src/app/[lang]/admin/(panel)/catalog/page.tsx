"use client";

import clsx from "clsx";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader, useToast } from "@/components/admin/ui";
import { CategoryIcon, ICON_NAMES } from "@/components/ui/CategoryIcon";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { errorMessages } from "@/lib/api";
import type { Brand, Category, System } from "@/lib/types";

type Tab = "categories" | "brands" | "systems";
type Row = Partial<Category & Brand & System> & { id?: number };

export default function CatalogAdmin() {
  const { lang, t } = useI18n();
  const c = t.admin.catalog;
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("categories");
  const [rows, setRows] = useState<Row[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [editing, setEditing] = useState<Row | null>(null);

  const load = useCallback(() => {
    adminFetch<Row[]>(`/admin/${tab}/`).then(setRows);
    adminFetch<Brand[]>(`/admin/brands/`).then(setBrands);
  }, [tab]);
  useEffect(() => { setEditing(null); load(); }, [load]);

  const save = async () => {
    if (!editing) return;
    const body: Record<string, unknown> = { name: editing.name };
    if (tab === "categories") Object.assign(body, { name_en: editing.name_en ?? "", icon: editing.icon ?? "", description: editing.description ?? "", description_en: editing.description_en ?? "" });
    if (tab === "systems") body.brand = editing.brand ?? null;
    try {
      await adminFetch(`/admin/${tab}/${editing.id ? `${editing.id}/` : ""}`, { method: editing.id ? "PATCH" : "POST", body: JSON.stringify(body) });
      setEditing(null);
      load();
      toast("✓");
    } catch (err) {
      toast(errorMessages(err)[0] ?? t.common.error, "error");
    }
  };

  const remove = async (row: Row) => {
    if (!(await confirm({ title: c.confirmDelete, item: lang === "en" && row.name_en ? row.name_en : row.name, message: t.confirm.irreversible }))) return;
    try {
      await adminFetch(`/admin/${tab}/${row.id}/`, { method: "DELETE" });
      load();
    } catch (err) {
      toast(errorMessages(err)[0] ?? t.common.error, "error");
    }
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: "categories", label: c.categories },
    { key: "brands", label: c.brands },
    { key: "systems", label: c.systems },
  ];

  const editor = editing && (
    <div className="grid gap-3 rounded-xl border border-brand-200 bg-brand-50/40 p-4 sm:grid-cols-2">
      <div>
        <label className="label">{c.name}</label>
        <input className="input" autoFocus value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
      </div>
      {tab === "categories" && (
        <>
          <div>
            <label className="label">{c.nameEn}</label>
            <input className="input" value={editing.name_en ?? ""} onChange={(e) => setEditing({ ...editing, name_en: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">{c.icon}</label>
            <div className="flex flex-wrap gap-2">
              {ICON_NAMES.map((n) => (
                <button key={n} type="button" onClick={() => setEditing({ ...editing, icon: n })} className={clsx("grid size-10 place-items-center rounded-xl border transition", editing.icon === n ? "border-brand-600 bg-brand-600 text-white" : "border-zinc-200 bg-white hover:border-zinc-400")}>
                  <CategoryIcon name={n} className="size-4.5" />
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      {tab === "systems" && (
        <div>
          <label className="label">{c.brand}</label>
          <select className="input" value={editing.brand ?? ""} onChange={(e) => setEditing({ ...editing, brand: e.target.value ? Number(e.target.value) : null })}>
            <option value="">—</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn-primary" onClick={save}><Check className="size-4" /> {t.common.save}</button>
        <button className="btn-outline" onClick={() => setEditing(null)}><X className="size-4" /> {t.common.cancel}</button>
      </div>
    </div>
  );

  return (
    <>
      <PageHeader title={c.title} actions={<button className="btn-primary" onClick={() => setEditing({ name: "" })}><Plus className="size-4" /> {c.newItem}</button>} />
      <div className="mb-6 inline-flex gap-1 rounded-xl bg-zinc-200/60 p-1">
        {tabs.map((x) => (
          <button key={x.key} onClick={() => setTab(x.key)} className={clsx("rounded-lg px-4 py-2 text-sm font-semibold transition", tab === x.key ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-500 hover:text-zinc-900")}>
            {x.label}
          </button>
        ))}
      </div>

      {editing && !editing.id && <div className="mb-4">{editor}</div>}

      <div className="card divide-y divide-zinc-100">
        {rows.map((row) =>
          editing?.id === row.id ? (
            <div key={row.id} className="p-3">{editor}</div>
          ) : (
            <div key={row.id} className="group flex items-center gap-4 px-5 py-3.5">
              {tab === "categories" && (
                <span className="grid size-10 place-items-center rounded-xl bg-zinc-100 text-zinc-600"><CategoryIcon name={row.icon ?? ""} className="size-5" /></span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-medium">{lang === "en" && row.name_en ? row.name_en : row.name}</p>
                <p className="text-xs text-zinc-500">
                  {tab === "categories" && (lang === "en" ? row.name : row.name_en)}
                  {tab === "systems" && row.brand_name}
                  {tab === "brands" && row.slug}
                </p>
              </div>
              <span className="badge bg-zinc-100 text-zinc-600">{row.product_count} {c.products.toLowerCase()}</span>
              <div className="flex gap-1 opacity-60 transition group-hover:opacity-100">
                <button className="rounded-lg p-2 hover:bg-zinc-100" onClick={() => setEditing(row)}><Pencil className="size-4" /></button>
                <button className="rounded-lg p-2 hover:bg-brand-50 hover:text-brand-600" onClick={() => remove(row)}><Trash2 className="size-4" /></button>
              </div>
            </div>
          ),
        )}
      </div>
    </>
  );
}
