"use client";

import { ArrowLeft, Building2, Calendar, Globe, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Panel, Skeleton, StatCard, StatusBadge } from "@/components/admin/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { formatDate, formatPrice } from "@/lib/format";
import type { CustomerDetail } from "@/lib/types";
import { DollarSign, ShoppingBag } from "lucide-react";

export default function CustomerPage() {
  const { lang, t } = useI18n();
  const c = t.admin.customers;
  const { id } = useParams<{ id: string }>();
  const [u, setU] = useState<CustomerDetail | null>(null);
  useEffect(() => { adminFetch<CustomerDetail>(`/admin/customers/${id}/`).then(setU); }, [id]);
  if (!u) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-80" /></div>;
  const avg = u.orders_count ? Number(u.total_spent) / u.orders_count : 0;

  return (
    <>
      <div className="mb-8 flex items-center gap-4">
        <Link href={`/${lang}/admin/customers`} className="grid size-9 place-items-center rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100"><ArrowLeft className="size-4" /></Link>
        <span className="grid size-12 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-bold text-white uppercase">{(u.first_name[0] ?? "") + (u.last_name[0] ?? "")}</span>
        <div>
          <h1 className="font-display text-2xl font-bold">{u.first_name} {u.last_name}</h1>
          <p className="text-sm text-zinc-500">{u.email}</p>
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label={c.columns.orders} value={String(u.orders_count)} icon={ShoppingBag} accent="sky" />
            <StatCard label={c.columns.spent} value={formatPrice(u.total_spent, lang)} icon={DollarSign} accent="brand" />
            <StatCard label={t.admin.dashboard.averageOrder} value={formatPrice(avg, lang)} icon={DollarSign} accent="emerald" />
          </div>
          <Panel title={c.history}>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-zinc-100">
                {u.orders.map((o) => (
                  <tr key={o.id} className="hover:bg-zinc-50">
                    <td className="px-5 py-3"><Link href={`/${lang}/admin/orders/${o.id}`} className="font-mono font-semibold hover:text-brand-600">{o.number}</Link></td>
                    <td className="px-5 py-3 text-zinc-500">{formatDate(o.created_at, lang)}</td>
                    <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                    <td className="px-5 py-3 text-right font-semibold">{formatPrice(o.total, lang)}</td>
                  </tr>
                ))}
                {!u.orders.length && <tr><td className="px-5 py-8 text-center text-zinc-500">{c.never}</td></tr>}
              </tbody>
            </table>
          </Panel>
        </div>
        <Panel title={c.profile}>
          <div className="space-y-3 p-5 text-sm text-zinc-600">
            <p className="flex items-center gap-2"><Mail className="size-4 text-zinc-400" /> <a href={`mailto:${u.email}`} className="hover:text-brand-600">{u.email}</a></p>
            {u.phone && <p className="flex items-center gap-2"><Phone className="size-4 text-zinc-400" /> {u.phone}</p>}
            {u.company && <p className="flex items-center gap-2"><Building2 className="size-4 text-zinc-400" /> {u.company}</p>}
            {(u.address || u.city) && <p className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-zinc-400" /> <span>{u.address}<br />{u.city} {u.province} {u.postal_code}</span></p>}
            <p className="flex items-center gap-2"><Globe className="size-4 text-zinc-400" /> {c.language} : {u.language.toUpperCase()}</p>
            <p className="flex items-center gap-2"><Calendar className="size-4 text-zinc-400" /> {c.columns.joined} {formatDate(u.date_joined, lang)}</p>
          </div>
        </Panel>
      </div>
    </>
  );
}
