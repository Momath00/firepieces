"use client";

import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PageHeader, Skeleton } from "@/components/admin/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { formatDate, formatPrice } from "@/lib/format";
import type { Customer, Paginated } from "@/lib/types";

export default function Page() {
  return <Suspense><Customers /></Suspense>;
}

function Customers() {
  const { lang, t } = useI18n();
  const c = t.admin.customers;
  const router = useRouter();
  const params = useSearchParams();
  const [data, setData] = useState<Paginated<Customer> | null>(null);
  const [search, setSearch] = useState(params.get("search") ?? "");
  const page = Number(params.get("page") ?? 1);

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params.toString());
    v ? next.set(k, v) : next.delete(k);
    if (k !== "page") next.delete("page");
    router.replace(`?${next}`);
  };

  useEffect(() => {
    setData(null);
    const q = new URLSearchParams({ page: String(page) });
    if (params.get("search")) q.set("search", params.get("search")!);
    adminFetch<Paginated<Customer>>(`/admin/customers/?${q}`).then(setData);
  }, [page, params]);

  const pages = data ? Math.max(1, Math.ceil(data.count / 24)) : 1;

  return (
    <>
      <PageHeader title={c.title} subtitle={data ? t.catalog.results(data.count) : undefined} />
      <div className="card overflow-hidden">
        <div className="border-b border-zinc-100 p-4">
          <form className="relative max-w-sm" onSubmit={(e) => { e.preventDefault(); setParam("search", search || null); }}>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
            <input className="input pl-10" placeholder={c.searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs font-semibold tracking-wide text-zinc-500 uppercase">
              <tr>
                <th className="px-5 py-3">{c.columns.customer}</th>
                <th className="px-5 py-3">{c.columns.company}</th>
                <th className="px-5 py-3">{c.columns.city}</th>
                <th className="px-5 py-3 text-right">{c.columns.orders}</th>
                <th className="px-5 py-3 text-right">{c.columns.spent}</th>
                <th className="px-5 py-3">{c.columns.last}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {!data && [0, 1, 2, 3].map((i) => <tr key={i}><td colSpan={6} className="px-5 py-3"><Skeleton className="h-9" /></td></tr>)}
              {data?.results.length === 0 && (
                <tr><td colSpan={6} className="py-16 text-center text-zinc-500"><Users className="mx-auto mb-2 size-8 text-zinc-300" />{c.empty}</td></tr>
              )}
              {data?.results.map((u) => (
                <tr key={u.id} onClick={() => router.push(`/${lang}/admin/customers/${u.id}`)} className="cursor-pointer hover:bg-zinc-50/70">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-xs font-bold text-zinc-600 uppercase">
                        {(u.first_name[0] ?? "") + (u.last_name[0] ?? "")}
                      </span>
                      <div>
                        <Link href={`/${lang}/admin/customers/${u.id}`} className="font-medium hover:text-brand-600">{u.first_name} {u.last_name}</Link>
                        <p className="text-xs text-zinc-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-zinc-600">{u.company || c.never}</td>
                  <td className="px-5 py-3.5 text-zinc-600">{u.city ? `${u.city}, ${u.province}` : c.never}</td>
                  <td className="px-5 py-3.5 text-right font-medium tabular-nums">{u.orders_count}</td>
                  <td className="px-5 py-3.5 text-right font-semibold">{formatPrice(u.total_spent, lang)}</td>
                  <td className="px-5 py-3.5 text-zinc-500">{u.last_order ? formatDate(u.last_order, lang) : c.never}</td>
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
