"use client";

import clsx from "clsx";
import { AlertTriangle, ArrowRight, Clock, DollarSign, Package, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SalesChart } from "@/components/admin/SalesChart";
import { PageHeader, Panel, STATUS_DOT, Skeleton, StatCard, StatusBadge } from "@/components/admin/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { formatDate, formatPrice } from "@/lib/format";
import type { Stats } from "@/lib/types";

const PERIODS = [7, 30, 90];

export default function DashboardPage() {
  const { lang, t } = useI18n();
  const d = t.admin.dashboard;
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    setStats(null);
    adminFetch<Stats>(`/admin/stats/?days=${days}`).then(setStats).catch(() => {});
  }, [days]);

  const base = `/${lang}/admin`;
  const totalStatus = stats?.status_breakdown.reduce((n, s) => n + s.count, 0) ?? 0;

  return (
    <>
      <PageHeader
        title={d.title}
        subtitle={d.subtitle}
        actions={
          <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
            {PERIODS.map((p) => (
              <button
                key={p}
                onClick={() => setDays(p)}
                className={clsx("rounded-lg px-3 py-1.5 text-sm font-medium transition", p === days ? "bg-zinc-900 text-white" : "text-zinc-500 hover:text-zinc-900")}
              >
                {d.period(p)}
              </button>
            ))}
          </div>
        }
      />

      {!stats ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}</div>
          <Skeleton className="h-80" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={d.revenue} value={formatPrice(stats.revenue, lang)} icon={DollarSign} growth={stats.revenue_growth} accent="brand" />
            <StatCard label={d.orders} value={String(stats.orders)} icon={ShoppingBag} growth={stats.orders_growth} accent="sky" />
            <StatCard label={d.averageOrder} value={formatPrice(stats.average_order, lang)} icon={Package} accent="emerald"
              hint={`${stats.products_active} ${d.activeProducts} · ${stats.out_of_stock} ${d.outOfStock}`} />
            <StatCard label={d.pending} value={String(stats.pending_orders)} icon={Clock} accent="amber" hint={d.newCustomers(stats.new_customers ?? 0)} />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Panel title={d.salesChart} className="xl:col-span-2">
              <div className="p-4 pt-6"><SalesChart data={stats.series} /></div>
            </Panel>
            <Panel title={d.statusBreakdown}>
              <div className="space-y-4 p-5">
                <div className="flex h-3 overflow-hidden rounded-full bg-zinc-100">
                  {stats.status_breakdown.map((s) => (
                    <div key={s.status} className={STATUS_DOT[s.status]} style={{ width: `${(s.count / Math.max(1, totalStatus)) * 100}%` }} />
                  ))}
                </div>
                <ul className="space-y-2.5">
                  {stats.status_breakdown.sort((a, b) => b.count - a.count).map((s) => (
                    <li key={s.status} className="flex items-center justify-between text-sm">
                      <Link href={`${base}/orders?status=${s.status}`} className="flex items-center gap-2.5 hover:underline">
                        <span className={clsx("size-2.5 rounded-full", STATUS_DOT[s.status])} /> {t.status[s.status]}
                      </Link>
                      <span className="font-semibold tabular-nums">{s.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Panel>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Panel title={d.recentOrders} className="xl:col-span-2" action={<Link href={`${base}/orders`} className="text-sm font-semibold text-brand-600">{d.viewAll} →</Link>}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-zinc-100">
                    {stats.recent_orders.map((o) => (
                      <tr key={o.id} className="hover:bg-zinc-50">
                        <td className="px-5 py-3"><Link href={`${base}/orders/${o.id}`} className="font-mono font-semibold hover:text-brand-600">{o.number}</Link></td>
                        <td className="px-5 py-3"><p className="font-medium">{o.customer_name}</p><p className="text-xs text-zinc-500">{o.company}</p></td>
                        <td className="px-5 py-3 text-zinc-500">{formatDate(o.created_at, lang)}</td>
                        <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                        <td className="px-5 py-3 text-right font-semibold">{formatPrice(o.total, lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>

            <div className="space-y-6">
              <Panel title={d.topProducts}>
                <ul className="divide-y divide-zinc-100">
                  {stats.top_products.map((p, i) => (
                    <li key={p.sku} className="flex items-center gap-3 px-5 py-3">
                      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-zinc-100 text-xs font-bold text-zinc-600">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-zinc-500">{p.units} {d.units}</p>
                      </div>
                      <span className="text-sm font-semibold">{formatPrice(p.revenue, lang)}</span>
                    </li>
                  ))}
                </ul>
              </Panel>

              <Panel title={d.lowStock} action={<Link href={`${base}/products?low_stock=true`} className="text-sm font-semibold text-brand-600">{d.viewAll} →</Link>}>
                {stats.low_stock.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-zinc-500">{d.allGood}</p>
                ) : (
                  <ul className="divide-y divide-zinc-100">
                    {stats.low_stock.map((p) => (
                      <li key={p.id}>
                        <Link href={`${base}/products/${p.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-zinc-50">
                          <AlertTriangle className={clsx("size-4 shrink-0", p.stock === 0 ? "text-brand-600" : "text-amber-500")} />
                          <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                          <span className={clsx("badge", p.stock === 0 ? "bg-brand-50 text-brand-700" : "bg-amber-50 text-amber-700")}>{p.stock}</span>
                          <ArrowRight className="size-3.5 text-zinc-400" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
