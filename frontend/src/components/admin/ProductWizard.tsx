"use client";

import clsx from "clsx";
import { AlertCircle, ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { ApiError, errorMessages } from "@/lib/api";
import type { AdminProduct, ProductImage } from "@/lib/types";
import { ImageManager } from "./ImageManager";
import {
  EMPTY_PRODUCT, GeneralFields, OrganisationFields, PricingFields, productBody, StatusFields, TranslationFields, useProductRefs,
  type ProductForm, type SetField,
} from "./ProductFields";
import { useToast } from "./ui";

const GENERAL = 0, PRICING = 1, ORGANISATION = 2, TRANSLATION = 3, PHOTOS = 4;

/** Étape où corriger chaque champ refusé par le serveur (les autres champs sont à la première). */
const FIELD_STEP: Record<string, number> = {
  price: PRICING, compare_at_price: PRICING, stock: PRICING, low_stock_threshold: PRICING, pack_size: PRICING,
  category: ORGANISATION, brand: ORGANISATION, systems: ORGANISATION, is_active: ORGANISATION, is_featured: ORGANISATION,
  name_en: TRANSLATION, short_description_en: TRANSLATION, description_en: TRANSLATION, specs_en: TRANSLATION,
};

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]):not([hidden]), select, textarea, a[href]';

/** Création d'un produit dans une fenêtre, étape par étape. Le produit est enregistré avant l'étape des photos. */
export function ProductWizard({ onSaved, onClose }: { onSaved: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const f = t.admin.productForm;
  const toast = useToast();
  const confirm = useConfirm();
  const refs = useProductRefs();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState(GENERAL);
  const [form, setForm] = useState<ProductForm>(EMPTY_PRODUCT);
  const [productId, setProductId] = useState<number | null>(null);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const steps = [f.general, f.pricing, f.organisation, f.translations, f.images];
  const set: SetField = (k, v) => {
    setDirty(true);
    setForm((s) => ({ ...s, [k]: v }));
  };

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; };
  }, []);

  useEffect(() => {
    bodyRef.current?.scrollTo?.({ top: 0 });
    bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [step]);

  const close = async () => {
    if (saving) return;
    if (dirty && !(await confirm({ title: f.discard, item: form.name || undefined, message: f.discardMessage, confirmLabel: f.discardYes }))) return;
    if (productId !== null) onSaved();
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrors([]);
    if (step === PHOTOS) return close();
    if (step < TRANSLATION) return setStep(step + 1);
    setSaving(true);
    try {
      const saved = await adminFetch<AdminProduct>(productId === null ? "/admin/products/" : `/admin/products/${productId}/`, {
        method: productId === null ? "POST" : "PUT",
        body: productBody(form),
      });
      setProductId(saved.id);
      setDirty(false);
      toast(f.saved);
      onSaved();
      setStep(PHOTOS);
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs.length ? msgs : [t.common.error]);
      if (err instanceof ApiError && err.data && typeof err.data === "object") {
        const fields = Object.keys(err.data).filter((k) => k in EMPTY_PRODUCT);
        if (fields.length) setStep(Math.min(...fields.map((k) => FIELD_STEP[k] ?? GENERAL)));
      }
    } finally {
      setSaving(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      close();
    } else if (e.key === "Tab") {
      // Le focus reste dans la fenêtre.
      const items = [...(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-zinc-950/50 p-2 backdrop-blur-sm sm:p-6" onKeyDown={onKeyDown}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="border-b border-zinc-100 px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="font-display text-xl font-bold">{f.newTitle}</h2>
              <p className="text-sm text-zinc-500" aria-live="polite">{f.step(step + 1, steps.length)} · {steps[step]}</p>
            </div>
            <button type="button" onClick={close} aria-label={f.close} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"><X className="size-5" /></button>
          </div>
          <ol className="mt-4 flex gap-2">
            {steps.map((label, i) => (
              <li key={label} aria-current={i === step ? "step" : undefined} className="flex-1">
                <span className={clsx("block h-1.5 rounded-full transition", i <= step ? "bg-brand-600" : "bg-zinc-200")} />
                <span className={clsx("mt-1.5 hidden items-center gap-1 text-xs font-medium sm:flex", i === step ? "text-zinc-900" : "text-zinc-400")}>
                  {i < step && <Check className="size-3.5 text-brand-600" />}{label}
                </span>
              </li>
            ))}
          </ol>
        </header>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            {errors.length > 0 && (
              <div role="alert" className="mb-5 flex gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
                <AlertCircle className="size-5 shrink-0" />
                <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
              </div>
            )}
            {step === GENERAL && <GeneralFields form={form} set={set} />}
            {step === PRICING && <PricingFields form={form} set={set} />}
            {step === ORGANISATION && (
              <div className="space-y-6">
                <OrganisationFields form={form} set={set} refs={refs} />
                <div className="border-t border-zinc-100 pt-5"><StatusFields form={form} set={set} /></div>
              </div>
            )}
            {step === TRANSLATION && <TranslationFields form={form} set={set} />}
            {step === PHOTOS && productId !== null && (
              <>
                <p className="mb-4 text-sm text-zinc-500">{f.photosHint}</p>
                <ImageManager productId={productId} images={images} onChange={setImages} />
              </>
            )}
          </div>

          <footer className="flex items-center justify-between gap-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-4 sm:px-6">
            {step === GENERAL
              ? <button type="button" className="btn-outline" onClick={close}>{t.common.cancel}</button>
              : <button type="button" className="btn-outline" disabled={saving} onClick={() => { setErrors([]); setStep(step - 1); }}><ArrowLeft className="size-4" /> {f.previous}</button>}
            <button className="btn-primary" disabled={saving}>
              {saving ? t.common.loading : step === PHOTOS ? f.finish : step === TRANSLATION ? (productId === null ? f.create : t.common.save) : <>{f.next} <ArrowRight className="size-4" /></>}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
