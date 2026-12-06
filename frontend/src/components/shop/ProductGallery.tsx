"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n/I18nProvider";
import type { ProductImage as Img } from "@/lib/types";
import { ProductImage } from "./ProductImage";

/** Galerie multi-photos : miniatures, flèches, swipe, clavier, plein écran avec zoom. */
export function ProductGallery({ images, alt, icon }: { images: Img[]; alt: string; icon: string }) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const count = images.length;
  const go = useCallback((delta: number) => setActive((i) => (i + delta + count) % count), [count]);
  const current = images[active];

  // Swipe tactile
  const touchX = useRef<number | null>(null);
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => (touchX.current = e.touches[0].clientX),
    onTouchEnd: (e: React.TouchEvent) => {
      if (touchX.current === null) return;
      const dx = e.changedTouches[0].clientX - touchX.current;
      if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
      touchX.current = null;
    },
  };

  if (!count) {
    return (
      <div className="card aspect-square overflow-hidden">
        <ProductImage src={null} alt={alt} icon={icon} label={t.product.noImage} />
      </div>
    );
  }

  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row lg:sticky lg:top-32 lg:self-start">
      {count > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 sm:max-h-[34rem] sm:flex-col sm:overflow-y-auto sm:pb-0">
          {images.map((img, i) => (
            <button
              key={img.id}
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              aria-label={img.alt || `${alt} ${i + 1}`}
              className={clsx(
                "size-18 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition",
                i === active ? "border-brand-500" : "border-transparent opacity-70 ring-1 ring-zinc-200 hover:opacity-100",
              )}
            >
              <ProductImage src={img.image} alt={img.alt || alt} className="p-1.5" />
            </button>
          ))}
        </div>
      )}

      <div className="group card relative aspect-square flex-1 overflow-hidden" {...swipe}>
        <button className="block h-full w-full cursor-zoom-in" onClick={() => setOpen(true)} aria-label={t.product.zoom}>
          <ProductImage key={current.id} src={current.image} alt={current.alt || alt} className="animate-[fade_.3s_ease]" />
        </button>
        {current.alt && (
          <span className="badge pointer-events-none absolute bottom-3 left-3 bg-zinc-900/80 text-white backdrop-blur">{current.alt}</span>
        )}
        <span className="pointer-events-none absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-white/90 text-zinc-700 opacity-0 shadow-sm transition group-hover:opacity-100">
          <Expand className="size-4" />
        </span>
        {count > 1 && (
          <>
            <NavBtn side="left" label={t.product.previousPhoto} onClick={() => go(-1)} />
            <NavBtn side="right" label={t.product.nextPhoto} onClick={() => go(1)} />
            <span className="badge pointer-events-none absolute right-3 bottom-3 bg-white/90 text-zinc-700 shadow-xs">
              {active + 1} / {count}
            </span>
          </>
        )}
      </div>

      {open && createPortal(<Lightbox images={images} alt={alt} index={active} onIndex={setActive} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
}

function NavBtn({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={clsx(
        "absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-zinc-800 shadow-md transition hover:bg-zinc-900 hover:text-white sm:opacity-0 sm:group-hover:opacity-100",
        side === "left" ? "left-3" : "right-3",
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}

function Lightbox({
  images, alt, index, onIndex, onClose,
}: { images: Img[]; alt: string; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const count = images.length;
  const go = useCallback((d: number) => { setZoom(false); onIndex((index + d + count) % count); }, [index, count, onIndex]);
  const img = images[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [go, onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-zinc-950/95 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between p-4 text-sm text-zinc-400">
        <span>{index + 1} / {count}{img.alt && <span className="ml-3 text-white">{img.alt}</span>}</span>
        <button onClick={onClose} aria-label={t.product.close} className="grid size-10 place-items-center rounded-full text-white hover:bg-white/10"><X className="size-5" /></button>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={img.image}
          alt={img.alt || alt}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
            setZoom(!zoom);
          }}
          onMouseMove={(e) => {
            if (!zoom) return;
            const r = e.currentTarget.getBoundingClientRect();
            setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
          }}
          style={{ transformOrigin: origin }}
          className={clsx("max-h-full max-w-full rounded-xl bg-white object-contain transition-transform duration-300", zoom ? "scale-[2.2] cursor-zoom-out" : "cursor-zoom-in")}
        />
        {count > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label={t.product.previousPhoto} className="absolute left-4 grid size-12 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><ChevronLeft className="size-6" /></button>
            <button onClick={() => go(1)} aria-label={t.product.nextPhoto} className="absolute right-4 grid size-12 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><ChevronRight className="size-6" /></button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto p-4">
          {images.map((im, i) => (
            <button key={im.id} onClick={() => { setZoom(false); onIndex(i); }} className={clsx("size-16 shrink-0 overflow-hidden rounded-lg bg-white transition", i === index ? "ring-2 ring-brand-500" : "opacity-50 hover:opacity-100")}>
              <ProductImage src={im.image} alt={im.alt || alt} className="p-1" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
