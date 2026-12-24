"use client";

import clsx from "clsx";
import { CheckCircle2, TrendingDown, TrendingUp, X } from "lucide-react";
import { createContext, useCallback, useContext, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import type { OrderStatus } from "@/lib/types";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("card", className)}>
      {title && (
        <header className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function StatCard({
  label, value, icon: Icon, growth, hint, accent = "zinc",
}: {
  label: string; value: string; icon: React.ComponentType<{ className?: string }>; growth?: number | null; hint?: string;
  accent?: "brand" | "emerald" | "sky" | "amber" | "zinc";
}) {
  const { t } = useI18n();
  const accents = {
    brand: "bg-brand-50 text-brand-600",
    emerald: "bg-emerald-50 text-emerald-600",
    sky: "bg-sky-50 text-sky-600",
    amber: "bg-amber-50 text-amber-600",
    zinc: "bg-zinc-100 text-zinc-600",
  };
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-zinc-500">{label}</p>
        <span className={clsx("grid size-9 place-items-center rounded-xl", accents[accent])}><Icon className="size-4.5" /></span>
      </div>
      <p className="mt-3 font-display text-3xl font-bold tracking-tight">{value}</p>
      {growth !== undefined && growth !== null ? (
        <p className={clsx("mt-2 flex items-center gap-1 text-xs font-semibold", growth >= 0 ? "text-emerald-600" : "text-brand-600")}>
          {growth >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
          {growth > 0 ? "+" : ""}{growth} % <span className="font-normal text-zinc-400">{t.admin.dashboard.vsPrevious}</span>
        </p>
      ) : hint ? (
        <p className="mt-2 text-xs text-zinc-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const STATUS_STYLES: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  paid: "bg-sky-50 text-sky-700 ring-sky-200",
  processing: "bg-violet-50 text-violet-700 ring-violet-200",
  shipped: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-zinc-100 text-zinc-500 ring-zinc-200",
};

export const STATUS_DOT: Record<OrderStatus, string> = {
  pending: "bg-amber-500",
  paid: "bg-sky-500",
  processing: "bg-violet-500",
  shipped: "bg-indigo-500",
  delivered: "bg-emerald-500",
  cancelled: "bg-zinc-400",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useI18n();
  return (
    <span className={clsx("badge ring-1", STATUS_STYLES[status])}>
      <span className={clsx("size-1.5 rounded-full", STATUS_DOT[status])} />
      {t.status[status]}
    </span>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-3 text-sm font-medium text-zinc-700">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={clsx("relative h-6 w-11 rounded-full transition", checked ? "bg-brand-600" : "bg-zinc-300")}
      >
        <span className={clsx("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition", checked && "translate-x-5")} />
      </button>
      {label}
    </label>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-xl bg-zinc-200/70", className)} />;
}

/* --- Toasts --- */
type Toast = { id: number; message: string; tone: "success" | "error" };
const ToastContext = createContext<(message: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((ts) => [...ts, { id, message, tone }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed right-4 bottom-4 z-[120] space-y-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={clsx(
              "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl",
              toast.tone === "success" ? "bg-zinc-900" : "bg-brand-600",
            )}
          >
            {toast.tone === "success" ? <CheckCircle2 className="size-4 text-emerald-400" /> : <X className="size-4" />}
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
