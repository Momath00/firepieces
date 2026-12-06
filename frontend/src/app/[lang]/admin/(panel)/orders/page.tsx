"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, Inbox, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PageHeader, Skeleton, StatusBadge } from "@/components/admin/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { formatDate, formatPrice } from "@/lib/format";
import type { Order, OrderStatus, Paginated } from "@/lib/types";

const STATUSES: OrderStatus[] = ["pending", "paid", "processing", "shipped", "delivered", "cancelled"];

export default function Page() {
  return <Suspense><OrdersAdmin /></Suspense>;
}

function OrdersAdmin() {
  const { lang, t } = useI18n();
  const o = t.admin.orders;
  const router = useRouter();
  const params = useSearchParams();
  const [data, setData] = useState<Paginated<Order> | null>(null);
  const [search, setSearch] = useState(params.get("search") ?? "");
  const status = params.get("status") ?? "";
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
    if (status) q.set("status", status);
    if (params.get("search")) q.set("search", params.get("search")!);
    adminFetch<Paginated<Order>>(`/admin/orders/?${q}`).then(setData);
  }, [page, status, params]);

  const pages = data ? Math.max(1, Math.ceil(data.count / 24)) : 1;
  const tabs = [{ value: "", label: t.common.all }, ...STATUSES.map((s) => ({ value: s, label: t.status[s] }))];

  return (
    <>
      <PageHeader title={o.title} subtitle={data ? t.catalog.results(data.count) : undefined} />
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-zinc-100 p-4">
          <div className="flex gap-1 overflow-x-auto rounded-xl bg-zinc-100 p-1">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setParam("status", tab.value || null)}
                className={clsx("rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition", status === tab.value ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-500 hover:text-zinc-900")}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <form className="relative ml-auto min-w-60 flex-1 sm:max-w-xs" onSubmit={(e) => { e.preventDefault(); setParam("search", search || null); }}>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
            <input className="input pl-10" placeholder={o.searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs font-semibold tracking-wide text-zinc-500 uppercase">
              <tr>
                <th className="px-5 py-3">{o.columns.number}</th>
                <th className="px-5 py-3">{o.columns.customer}</th>
                <th className="px-5 py-3">{o.columns.date}</th>
                <th className="px-5 py-3">{o.columns.items}</th>
                <th className="px-5 py-3">{o.columns.status}</th>
                <th className="px-5 py-3 text-right">{o.columns.total}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {!data && [0, 1, 2, 3, 4].map((i) => <tr key={i}><td colSpan={6} className="px-5 py-3"><Skeleton className="h-9" /></td></tr>)}
              {data?.results.length === 0 && (
                <tr><td colSpan={6} className="py-16 text-center text-zinc-500"><Inbox className="mx-auto mb-2 size-8 text-zinc-300" />{o.empty}</td></tr>
              )}
              {data?.results.map((order) => (
                <tr key={order.id} onClick={() => router.push(`/${lang}/admin/orders/${order.id}`)} className="cursor-pointer hover:bg-zinc-50/70">
                  <td className="px-5 py-3.5"><Link href={`/${lang}/admin/orders/${order.id}`} className="font-mono font-semibold hover:text-brand-600">{order.number}</Link></td>
                  <td className="px-5 py-3.5">
                    <p className="font-medium">{order.customer_name}</p>
                    <p className="text-xs text-zinc-500">{order.company || order.email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-zinc-500">{formatDate(order.created_at, lang, true)}</td>
                  <td className="px-5 py-3.5 text-zinc-500">{order.items.reduce((n, i) => n + i.quantity, 0)}</td>
                  <td className="px-5 py-3.5"><StatusBadge status={order.status} /></td>
                  <td className="px-5 py-3.5 text-right font-semibold">{formatPrice(order.total, lang)}</td>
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
