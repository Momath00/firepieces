"use client";

import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Toggle } from "@/components/admin/ui";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import type { AdminProduct, Brand, Category, System } from "@/lib/types";

/* Champs d'un produit, partagés par la page de modification et la fenêtre de création par étapes. */

export type ProductForm = Omit<AdminProduct, "id" | "slug" | "category_name" | "brand_name" | "is_low_stock" | "images" | "created_at" | "updated_at" | "category"> & {
  category: number | "";
};

export const EMPTY_PRODUCT: ProductForm = {
  name: "", name_en: "", sku: "", mpn: "", category: "", brand: null, systems: [],
  short_description: "", short_description_en: "", description: "", description_en: "",
  specs: {}, specs_en: {}, price: "", compare_at_price: null, stock: 0, low_stock_threshold: 5,
  pack_size: 1, weight_kg: null, is_active: true, is_featured: false,
};

export type SetField = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => void;
export type ProductRefs = { categories: Category[]; brands: Brand[]; systems: System[] };
type SectionProps = { form: ProductForm; set: SetField };

/** Corps envoyé à l'API : les montants facultatifs vides deviennent `null`. */
export const productBody = (form: ProductForm) =>
  JSON.stringify({ ...form, compare_at_price: form.compare_at_price || null, weight_kg: form.weight_kg || null });

export function useProductRefs(): ProductRefs {
  const [refs, setRefs] = useState<ProductRefs>({ categories: [], brands: [], systems: [] });
  useEffect(() => {
    Promise.all([
      adminFetch<Category[]>("/admin/categories/"),
      adminFetch<Brand[]>("/admin/brands/"),
      adminFetch<System[]>("/admin/systems/"),
    ]).then(([categories, brands, systems]) => setRefs({ categories, brands, systems }));
  }, []);
  return refs;
}

export function GeneralFields({ form, set }: SectionProps) {
  const { t } = useI18n();
  const f = t.admin.productForm;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input label={f.name} value={form.name} onChange={(v) => set("name", v)} required className="sm:col-span-2" />
      <Input label={f.sku} value={form.sku} onChange={(v) => set("sku", v)} required mono />
      <Input label={f.mpn} value={form.mpn} onChange={(v) => set("mpn", v)} mono />
      <Input label={f.shortDescription} value={form.short_description} onChange={(v) => set("short_description", v)} className="sm:col-span-2" />
      <Textarea label={f.description} value={form.description} onChange={(v) => set("description", v)} className="sm:col-span-2" />
      <SpecsEditor label={f.specs} value={form.specs} onChange={(v) => set("specs", v)} className="sm:col-span-2" />
    </div>
  );
}

export function TranslationFields({ form, set }: SectionProps) {
  const { t } = useI18n();
  const f = t.admin.productForm;
  return (
    <div className="grid gap-4">
      <p className="-mt-1 text-sm text-zinc-500">{f.translationsHint}</p>
      <Input label={f.nameEn} value={form.name_en} onChange={(v) => set("name_en", v)} placeholder={form.name} />
      <Input label={f.shortDescriptionEn} value={form.short_description_en} onChange={(v) => set("short_description_en", v)} placeholder={form.short_description} />
      <Textarea label={f.descriptionEn} value={form.description_en} onChange={(v) => set("description_en", v)} />
      <SpecsEditor label={f.specsEn} value={form.specs_en} onChange={(v) => set("specs_en", v)} />
    </div>
  );
}

export function StatusFields({ form, set }: SectionProps) {
  const { t } = useI18n();
  const f = t.admin.productForm;
  return (
    <div className="flex flex-col items-start gap-4">
      <Toggle checked={form.is_active} onChange={(v) => set("is_active", v)} label={f.active} />
      <Toggle checked={form.is_featured} onChange={(v) => set("is_featured", v)} label={f.featured} />
    </div>
  );
}

export function PricingFields({ form, set }: SectionProps) {
  const { t } = useI18n();
  const f = t.admin.productForm;
  return (
    <div className="grid grid-cols-2 gap-4">
      <Input label={`${f.price} ($)`} type="number" step="0.01" min="0" value={form.price} onChange={(v) => set("price", v)} required />
      <Input label={`${f.compareAt} ($)`} type="number" step="0.01" min="0" value={form.compare_at_price ?? ""} onChange={(v) => set("compare_at_price", v || null)} />
      <Input label={f.stock} type="number" min="0" value={String(form.stock)} onChange={(v) => set("stock", Number(v))} required />
      <Input label={f.lowStockThreshold} type="number" min="0" value={String(form.low_stock_threshold)} onChange={(v) => set("low_stock_threshold", Number(v))} />
      <Input label={f.packSize} type="number" min="1" value={String(form.pack_size)} onChange={(v) => set("pack_size", Number(v))} className="col-span-2" />
    </div>
  );
}

export function OrganisationFields({ form, set, refs }: SectionProps & { refs: ProductRefs }) {
  const { lang, t } = useI18n();
  const f = t.admin.productForm;
  const id = useId();
  return (
    <div className="space-y-4">
      <div>
        <label className="label" htmlFor={`${id}-category`}>{f.category}</label>
        <select id={`${id}-category`} className="input" required value={form.category} onChange={(e) => set("category", e.target.value ? Number(e.target.value) : "")}>
          <option value="">{f.none}</option>
          {refs.categories.map((c) => <option key={c.id} value={c.id}>{lang === "en" && c.name_en ? c.name_en : c.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`${id}-brand`}>{f.brand}</label>
        <select id={`${id}-brand`} className="input" value={form.brand ?? ""} onChange={(e) => set("brand", e.target.value ? Number(e.target.value) : null)}>
          <option value="">{f.none}</option>
          {refs.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label">{f.systems}</label>
        <div className="flex flex-wrap gap-2">
          {refs.systems.map((s) => {
            const on = form.systems.includes(s.id);
            return (
              <button
                type="button"
                key={s.id}
                onClick={() => set("systems", on ? form.systems.filter((x) => x !== s.id) : [...form.systems, s.id])}
                className={clsx("rounded-full border px-3 py-1.5 text-xs font-semibold transition", on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400")}
              >
                {s.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Input({
  label, value, onChange, className, mono, ...props
}: { label: string; value: string; onChange: (v: string) => void; className?: string; mono?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  const id = useId();
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className={clsx("input", mono && "font-mono")} value={value} onChange={(e) => onChange(e.target.value)} {...props} />
    </div>
  );
}

function Textarea({ label, value, onChange, className }: { label: string; value: string; onChange: (v: string) => void; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>{label}</label>
      <textarea id={id} className="input min-h-32" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function SpecsEditor({ label, value, onChange, className }: { label: string; value: Record<string, string>; onChange: (v: Record<string, string>) => void; className?: string }) {
  const { t } = useI18n();
  const f = t.admin.productForm;
  const [rows, setRows] = useState<[string, string][]>(() => Object.entries(value));
  const confirm = useConfirm();
  const removeRow = async (index: number) => {
    const [k, v] = rows[index];
    // Ligne encore vide : rien à perdre, pas de confirmation.
    if ((k.trim() || v.trim()) && !(await confirm({ title: t.confirm.deleteSpec, item: [k, v].filter(Boolean).join(" : ") }))) return;
    commit(rows.filter((_, j) => j !== index));
  };
  const commit = (next: [string, string][]) => {
    setRows(next);
    onChange(Object.fromEntries(next.filter(([k]) => k.trim())));
  };
  return (
    <div className={className}>
      <label className="label">{label}</label>
      <div className="space-y-2">
        {rows.map(([k, v], i) => (
          <div key={i} className="flex gap-2">
            <input className="input w-2/5" placeholder={f.specKey} value={k} onChange={(e) => commit(rows.map((r, j) => (j === i ? [e.target.value, r[1]] : r)))} />
            <input className="input flex-1" placeholder={f.specValue} value={v} onChange={(e) => commit(rows.map((r, j) => (j === i ? [r[0], e.target.value] : r)))} />
            <button type="button" aria-label={t.common.delete} onClick={() => removeRow(i)} className="grid w-10 shrink-0 place-items-center rounded-xl text-zinc-400 hover:bg-brand-50 hover:text-brand-600"><Trash2 className="size-4" /></button>
          </div>
        ))}
        <button type="button" onClick={() => setRows([...rows, ["", ""]])} className="btn-ghost px-2 text-brand-600"><Plus className="size-4" /> {f.addSpec}</button>
      </div>
    </div>
  );
}
