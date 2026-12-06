import type { Locale } from "@/i18n/config";
import type { Brand, Category, Paginated, ProductDetail, ProductSummary, System, Totals } from "./types";

/** URL de l'API : réseau Docker interne côté serveur, URL publique côté navigateur. */
export const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
export const API_URL =
  typeof window === "undefined" ? (process.env.INTERNAL_API_URL ?? PUBLIC_API_URL) : PUBLIC_API_URL;

export class ApiError extends Error {
  constructor(public status: number, public data: unknown) {
    super(`API ${status}`);
  }
}

export async function api<T>(path: string, init: RequestInit & { revalidate?: number } = {}): Promise<T> {
  // Par défaut pas de cache : stock, prix et photos modifiés dans l'admin sont visibles immédiatement.
  const { revalidate = 0, headers, ...rest } = init;
  const res = await fetch(`${API_URL}/api${path}`, {
    ...rest,
    headers: { "Content-Type": "application/json", ...headers },
    ...(rest.method && rest.method !== "GET" ? {} : revalidate ? { next: { revalidate } } : { cache: "no-store" as const }),
  });
  if (!res.ok) {
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {}
    throw new ApiError(res.status, data);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

function qs(params: Record<string, string | number | boolean | undefined | null>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  return s.toString();
}

export const shop = {
  categories: (lang: Locale) => api<Category[]>(`/categories/?${qs({ lang })}`),
  brands: () => api<Brand[]>(`/brands/`),
  systems: () => api<System[]>(`/systems/`),
  products: (lang: Locale, params: Record<string, string | undefined> = {}) =>
    api<Paginated<ProductSummary>>(`/products/?${qs({ lang, ...params })}`),
  product: (lang: Locale, slug: string) => api<ProductDetail>(`/products/${encodeURIComponent(slug)}/?${qs({ lang })}`),
  related: (lang: Locale, slug: string) =>
    api<ProductSummary[]>(`/products/${encodeURIComponent(slug)}/related/?${qs({ lang })}`),
  quote: (items: { product_id: number; quantity: number }[], province: string) =>
    api<Totals>(`/orders/quote/`, { method: "POST", body: JSON.stringify({ items, province }) }),
};

/** Transforme une erreur DRF en liste de messages lisibles. */
export function errorMessages(err: unknown): string[] {
  if (!(err instanceof ApiError) || !err.data || typeof err.data !== "object") return [];
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(err.data);
  return out;
}
