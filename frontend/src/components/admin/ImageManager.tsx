"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, GripVertical, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { errorMessages } from "@/lib/api";
import type { ProductImage } from "@/lib/types";
import { useToast } from "./ui";

const MAX = 15;

type Pending = { key: string; preview: string };

/** Galerie d'un produit : plusieurs photos (angles), glisser-déposer, ordre, photo principale, libellé. */
export function ImageManager({
  productId, images, onChange,
}: { productId: number | string; images: ProductImage[]; onChange: (images: ProductImage[]) => void }) {
  const { t } = useI18n();
  const f = t.admin.productForm;
  const toast = useToast();
  const confirm = useConfirm();
  // Liste à jour même si un envoi se termine pendant que la confirmation est ouverte.
  const latest = useRef(images);
  latest.current = images;
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const base = `/admin/products/${productId}/images`;

  const upload = async (list: FileList | File[]) => {
    const files = Array.from(list).filter((file) => file.type.startsWith("image/"));
    if (!files.length) return;
    const room = MAX - images.length;
    if (files.length > room) toast(`Max ${MAX}`, "error");
    const batch = files.slice(0, Math.max(0, room));
    const previews = batch.map((file, i) => ({ key: `${Date.now()}-${i}`, preview: URL.createObjectURL(file) }));
    setPending(previews);
    let current = images;
    for (let i = 0; i < batch.length; i++) {
      setProgress([i, batch.length]);
      const fd = new FormData();
      fd.append("image", batch[i]);
      try {
        const created = await adminFetch<ProductImage[]>(`${base}/`, { method: "POST", body: fd });
        current = [...current, ...created];
        onChange(current);
      } catch (err) {
        toast(errorMessages(err)[0] ?? t.common.error, "error");
      }
      setPending((p) => p.filter((x) => x.key !== previews[i].key));
      URL.revokeObjectURL(previews[i].preview);
    }
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const saveOrder = async (next: ProductImage[]) => {
    const previous = images;
    onChange(next);
    try {
      onChange(await adminFetch<ProductImage[]>(`${base}/reorder/`, { method: "POST", body: JSON.stringify({ order: next.map((i) => i.id) }) }));
    } catch {
      onChange(previous);
      toast(t.common.error, "error");
    }
  };

  const move = (index: number, to: number) => {
    if (to < 0 || to >= images.length) return;
    const next = [...images];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    saveOrder(next);
  };

  const remove = async (img: ProductImage) => {
    if (!(await confirm({ title: t.confirm.deletePhoto, item: img.alt || undefined, message: t.confirm.irreversible }))) return;
    onChange(latest.current.filter((i) => i.id !== img.id));
    await adminFetch(`${base}/${img.id}/`, { method: "DELETE" }).catch(() => toast(t.common.error, "error"));
  };

  const saveLabel = async (img: ProductImage, alt: string) => {
    if (alt === img.alt) return;
    onChange(images.map((i) => (i.id === img.id ? { ...i, alt } : i)));
    await adminFetch(`${base}/${img.id}/`, { method: "PATCH", body: JSON.stringify({ alt }) }).catch(() => toast(t.common.error, "error"));
  };

  return (
    <div className="space-y-4">
      {/* Zone de dépôt */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { if (dragId === null) { e.preventDefault(); setOver(true); } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { if (dragId !== null) return; e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}
        disabled={images.length >= MAX || progress !== null}
        className={clsx(
          "flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition disabled:cursor-not-allowed disabled:opacity-60",
          over ? "border-brand-500 bg-brand-50 text-brand-700" : "border-zinc-300 text-zinc-500 hover:border-brand-400 hover:bg-brand-50/40",
        )}
      >
        <span className={clsx("grid size-12 place-items-center rounded-2xl transition", over ? "bg-brand-600 text-white" : "bg-zinc-100 text-zinc-500")}>
          {progress ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
        </span>
        <span className="font-semibold text-zinc-800">{progress ? f.uploading(progress[0] + 1, progress[1]) : f.dropHere}</span>
        <span className="text-sm">{f.dropOr}</span>
        <span className="max-w-md text-xs text-zinc-400">{f.dropHint}</span>
      </button>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} />

      {(images.length > 0 || pending.length > 0) && (
        <>
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="flex items-center gap-1.5"><GripVertical className="size-3.5" /> {f.dragToReorder}</span>
            <span className="font-medium">{f.imagesCount(images.length, MAX)}</span>
          </div>
          <datalist id="angle-presets">{f.anglePresets.map((a) => <option key={a} value={a} />)}</datalist>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {images.map((img, i) => (
              <li
                key={img.id}
                draggable
                onDragStart={(e) => { setDragId(img.id); e.dataTransfer.effectAllowed = "move"; }}
                onDragEnd={() => setDragId(null)}
                onDragOver={(e) => { if (dragId !== null) e.preventDefault(); }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragId === null || dragId === img.id) return;
                  move(images.findIndex((x) => x.id === dragId), i);
                  setDragId(null);
                }}
                className={clsx(
                  "group overflow-hidden rounded-2xl border bg-white transition",
                  i === 0 ? "border-brand-300 ring-2 ring-brand-100" : "border-zinc-200",
                  dragId === img.id && "scale-95 opacity-40",
                )}
              >
                <div className="relative aspect-square cursor-grab bg-zinc-50 active:cursor-grabbing">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.image} alt={img.alt} className="h-full w-full object-contain p-3" draggable={false} />
                  <span className={clsx("absolute top-2 left-2 badge", i === 0 ? "bg-brand-600 text-white" : "bg-white/90 text-zinc-600 shadow-xs")}>
                    {i === 0 ? <><Star className="size-3 fill-current" /> {f.main}</> : `#${i + 1}`}
                  </span>
                  <div className="absolute inset-x-2 bottom-2 flex justify-between opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                    <div className="flex gap-1">
                      <IconBtn label={f.moveLeft} onClick={() => move(i, i - 1)} disabled={i === 0}><ChevronLeft className="size-4" /></IconBtn>
                      <IconBtn label={f.moveRight} onClick={() => move(i, i + 1)} disabled={i === images.length - 1}><ChevronRight className="size-4" /></IconBtn>
                    </div>
                    <div className="flex gap-1">
                      {i !== 0 && <IconBtn label={f.makeMain} onClick={() => move(i, 0)}><Star className="size-4" /></IconBtn>}
                      <IconBtn label={t.common.delete} onClick={() => remove(img)} danger><Trash2 className="size-4" /></IconBtn>
                    </div>
                  </div>
                </div>
                <input
                  className="w-full border-t border-zinc-100 px-3 py-2 text-xs text-zinc-700 placeholder:text-zinc-400 focus:bg-brand-50/40 focus:outline-none"
                  placeholder={f.angleLabel}
                  list="angle-presets"
                  defaultValue={img.alt}
                  onBlur={(e) => saveLabel(img, e.target.value.trim())}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), e.currentTarget.blur())}
                  aria-label={f.angleLabel}
                />
              </li>
            ))}
            {pending.map((p) => (
              <li key={p.key} className="relative aspect-square overflow-hidden rounded-2xl border border-zinc-200 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt="" className="h-full w-full object-contain p-3 opacity-40" />
                <Loader2 className="absolute inset-0 m-auto size-6 animate-spin text-brand-600" />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={clsx("grid size-8 place-items-center rounded-lg bg-white/95 shadow-sm transition disabled:opacity-30", danger ? "text-zinc-600 hover:bg-brand-600 hover:text-white" : "text-zinc-700 hover:bg-zinc-900 hover:text-white")}
    >
      {children}
    </button>
  );
}
