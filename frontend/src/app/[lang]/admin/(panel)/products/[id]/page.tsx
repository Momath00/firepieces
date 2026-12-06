"use client";

import clsx from "clsx";
import { AlertCircle, ArrowLeft, Languages, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ImageManager } from "@/components/admin/ImageManager";
import { Panel, Skeleton, Toggle, useToast } from "@/components/admin/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { errorMessages } from "@/lib/api";
import type { AdminProduct, Brand, Category, ProductImage, System } from "@/lib/types";

type Form = Omit<AdminProduct, "id" | "slug" | "category_name" | "brand_name" | "is_low_stock" | "images" | "created_at" | "updated_at" | "category"> & {
  category: number | "";
};

const EMPTY: Form = {
  name: "", name_en: "", sku: "", mpn: "", category: "", brand: null, systems: [],
  short_description: "", short_description_en: "", description: "", description_en: "",
  specs: {}, specs_en: {}, price: "", compare_at_price: null, stock: 0, low_stock_threshold: 5,
  pack_size: 1, weight_kg: null, is_active: true, is_featured: false,
};

export default function ProductFormPage() {
  const { lang, t } = useI18n();
  const f = t.admin.productForm;
  const toast = useToast();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";

  const [form, setForm] = useState<Form | null>(isNew ? EMPTY : null);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [refs, setRefs] = useState<{ categories: Category[]; brands: Brand[]; systems: System[] }>({ categories: [], brands: [], systems: [] });
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      adminFetch<Category[]>("/admin/categories/"),
      adminFetch<Brand[]>("/admin/brands/"),
      adminFetch<System[]>("/admin/systems/"),
    ]).then(([categories, brands, systems]) => setRefs({ categories, brands, systems }));
    if (!isNew) {
      adminFetch<AdminProduct>(`/admin/products/${id}/`).then((p) => {
        setForm({ ...EMPTY, ...p });
        setImages(p.images);
      });
    }
  }, [id, isNew]);

  if (!form) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96" /></div>;

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((s) => s && { ...s, [k]: v });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors([]);
    const body = { ...form, compare_at_price: form.compare_at_price || null, weight_kg: form.weight_kg || null };
    try {
      const saved = await adminFetch<AdminProduct>(isNew ? "/admin/products/" : `/admin/products/${id}/`, {
        method: isNew ? "POST" : "PUT",
        body: JSON.stringify(body),
      });
      toast(f.saved);
      if (isNew) router.replace(`/${lang}/admin/products/${saved.id}`);
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs.length ? msgs : [t.common.error]);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save}>
      <div className="sticky top-0 z-20 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50/90 px-4 py-4 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex items-center gap-3">
          <Link href={`/${lang}/admin/products`} className="grid size-9 place-items-center rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100"><ArrowLeft className="size-4" /></Link>
          <div>
            <h1 className="font-display text-2xl font-bold">{isNew ? f.newTitle : form.name}</h1>
            {!isNew && <p className="font-mono text-xs text-zinc-500">{form.sku}</p>}
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/${lang}/admin/products`} className="btn-outline">{t.common.cancel}</Link>
          <button className="btn-primary" disabled={saving}>{saving ? t.common.loading : t.common.save}</button>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="mb-6 flex gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
          <AlertCircle className="size-5 shrink-0" />
          <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Panel title={f.general}>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Input label={f.name} value={form.name} onChange={(v) => set("name", v)} required className="sm:col-span-2" />
              <Input label={f.sku} value={form.sku} onChange={(v) => set("sku", v)} required mono />
              <Input label={f.mpn} value={form.mpn} onChange={(v) => set("mpn", v)} mono />
              <Input label={f.shortDescription} value={form.short_description} onChange={(v) => set("short_description", v)} className="sm:col-span-2" />
              <Textarea label={f.description} value={form.description} onChange={(v) => set("description", v)} className="sm:col-span-2" />
              <SpecsEditor label={f.specs} value={form.specs} onChange={(v) => set("specs", v)} className="sm:col-span-2" />
            </div>
          </Panel>

          <Panel title={f.translations} action={<span className="badge bg-sky-50 text-sky-700"><Languages className="size-3.5" /> EN</span>}>
            <div className="grid gap-4 p-5">
              <p className="-mt-1 text-sm text-zinc-500">{f.translationsHint}</p>
              <Input label={f.nameEn} value={form.name_en} onChange={(v) => set("name_en", v)} placeholder={form.name} />
              <Input label={f.shortDescriptionEn} value={form.short_description_en} onChange={(v) => set("short_description_en", v)} placeholder={form.short_description} />
              <Textarea label={f.descriptionEn} value={form.description_en} onChange={(v) => set("description_en", v)} />
              <SpecsEditor label={f.specsEn} value={form.specs_en} onChange={(v) => set("specs_en", v)} />
            </div>
          </Panel>

          <Panel title={f.images}>
            <div className="p-5">
              {isNew ? <p className="text-sm text-zinc-500">{f.saveFirst}</p> : <ImageManager productId={id} images={images} onChange={setImages} />}
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={t.admin.products.columns.status}>
            <div className="space-y-4 p-5">
              <Toggle checked={form.is_active} onChange={(v) => set("is_active", v)} label={f.active} />
              <Toggle checked={form.is_featured} onChange={(v) => set("is_featured", v)} label={f.featured} />
            </div>
          </Panel>

          <Panel title={f.pricing}>
            <div className="grid grid-cols-2 gap-4 p-5">
              <Input label={`${f.price} ($)`} type="number" step="0.01" min="0" value={form.price} onChange={(v) => set("price", v)} required />
              <Input label={`${f.compareAt} ($)`} type="number" step="0.01" min="0" value={form.compare_at_price ?? ""} onChange={(v) => set("compare_at_price", v || null)} />
              <Input label={f.stock} type="number" min="0" value={String(form.stock)} onChange={(v) => set("stock", Number(v))} required />
              <Input label={f.lowStockThreshold} type="number" min="0" value={String(form.low_stock_threshold)} onChange={(v) => set("low_stock_threshold", Number(v))} />
              <Input label={f.packSize} type="number" min="1" value={String(form.pack_size)} onChange={(v) => set("pack_size", Number(v))} className="col-span-2" />
            </div>
          </Panel>

          <Panel title={f.organisation}>
            <div className="space-y-4 p-5">
              <div>
                <label className="label">{f.category}</label>
                <select className="input" required value={form.category} onChange={(e) => set("category", e.target.value ? Number(e.target.value) : "")}>
                  <option value="">{f.none}</option>
                  {refs.categories.map((c) => <option key={c.id} value={c.id}>{lang === "en" && c.name_en ? c.name_en : c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">{f.brand}</label>
                <select className="input" value={form.brand ?? ""} onChange={(e) => set("brand", e.target.value ? Number(e.target.value) : null)}>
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
          </Panel>
        </div>
      </div>
    </form>
  );
}

function Input({
  label, value, onChange, className, mono, ...props
}: { label: string; value: string; onChange: (v: string) => void; className?: string; mono?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      <input className={clsx("input", mono && "font-mono")} value={value} onChange={(e) => onChange(e.target.value)} {...props} />
    </div>
  );
}

function Textarea({ label, value, onChange, className }: { label: string; value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      <textarea className="input min-h-32" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function SpecsEditor({ label, value, onChange, className }: { label: string; value: Record<string, string>; onChange: (v: Record<string, string>) => void; className?: string }) {
  const { t } = useI18n();
  const f = t.admin.productForm;
  const [rows, setRows] = useState<[string, string][]>(() => Object.entries(value));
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
            <button type="button" onClick={() => commit(rows.filter((_, j) => j !== i))} className="grid w-10 shrink-0 place-items-center rounded-xl text-zinc-400 hover:bg-brand-50 hover:text-brand-600"><Trash2 className="size-4" /></button>
          </div>
        ))}
        <button type="button" onClick={() => setRows([...rows, ["", ""]])} className="btn-ghost px-2 text-brand-600"><Plus className="size-4" /> {f.addSpec}</button>
      </div>
    </div>
  );
}
