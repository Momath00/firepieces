"use client";

import { AlertCircle, ArrowLeft, Languages } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ImageManager } from "@/components/admin/ImageManager";
import {
  EMPTY_PRODUCT, GeneralFields, OrganisationFields, PricingFields, productBody, StatusFields, TranslationFields, useProductRefs,
  type ProductForm, type SetField,
} from "@/components/admin/ProductFields";
import { Panel, Skeleton, useToast } from "@/components/admin/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { errorMessages } from "@/lib/api";
import type { AdminProduct, ProductImage } from "@/lib/types";

/** Modification d'un produit (la création se fait dans ProductWizard, depuis la liste). */
export default function ProductFormPage() {
  const { lang, t } = useI18n();
  const f = t.admin.productForm;
  const toast = useToast();
  const { id } = useParams<{ id: string }>();
  const refs = useProductRefs();

  const [form, setForm] = useState<ProductForm | null>(null);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminFetch<AdminProduct>(`/admin/products/${id}/`).then((p) => {
      setForm({ ...EMPTY_PRODUCT, ...p });
      setImages(p.images);
    });
  }, [id]);

  if (!form) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96" /></div>;

  const set: SetField = (k, v) => setForm((s) => s && { ...s, [k]: v });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors([]);
    try {
      await adminFetch<AdminProduct>(`/admin/products/${id}/`, { method: "PUT", body: productBody(form) });
      toast(f.saved);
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
            <h1 className="font-display text-2xl font-bold">{form.name}</h1>
            <p className="font-mono text-xs text-zinc-500">{form.sku}</p>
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
          <Panel title={f.general}><div className="p-5"><GeneralFields form={form} set={set} /></div></Panel>
          <Panel title={f.translations} action={<span className="badge bg-sky-50 text-sky-700"><Languages className="size-3.5" /> EN</span>}>
            <div className="p-5"><TranslationFields form={form} set={set} /></div>
          </Panel>
          <Panel title={f.images}><div className="p-5"><ImageManager productId={id} images={images} onChange={setImages} /></div></Panel>
        </div>

        <div className="space-y-6">
          <Panel title={t.admin.products.columns.status}><div className="p-5"><StatusFields form={form} set={set} /></div></Panel>
          <Panel title={f.pricing}><div className="p-5"><PricingFields form={form} set={set} /></div></Panel>
          <Panel title={f.organisation}><div className="p-5"><OrganisationFields form={form} set={set} refs={refs} /></div></Panel>
        </div>
      </div>
    </form>
  );
}
