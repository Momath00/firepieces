"use client";

import clsx from "clsx";
import { ArrowLeft, Check, CreditCard, MapPin, RotateCcw, Truck } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/admin/ui";
import { useRequireAccount } from "@/components/shop/useRequireAccount";
import { useI18n } from "@/i18n/I18nProvider";
import { customerFetch } from "@/lib/customer-api";
import { formatDate, formatPrice } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";

const FLOW: OrderStatus[] = ["pending", "paid", "processing", "shipped", "delivered"];

export default function CustomerOrderPage() {
  const { lang, t } = useI18n();
  const a = t.account;
  const user = useRequireAccount();
  const { number } = useParams<{ number: string }>();
  const [order, setOrder] = useState<Order | null | false>(null);

  useEffect(() => {
    if (user) customerFetch<Order>(`/auth/orders/${number}/`).then(setOrder).catch(() => setOrder(false));
  }, [user, number]);

  if (order === false) return <div className="container-page py-24 text-center text-zinc-500">404</div>;
  if (!order) return <div className="container-page py-24 text-center text-zinc-400">{t.common.loading}</div>;
  const step = FLOW.indexOf(order.status);

  return (
    <div className="container-page max-w-4xl py-10">
      <Link href={`/${lang}/account`} className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900"><ArrowLeft className="size-4" /> {a.backToOrders}</Link>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-bold">{a.orderTitle(order.number)}</h1>
        <StatusBadge status={order.status} />
      </div>
      <p className="text-sm text-zinc-500">{a.orderPlaced(formatDate(order.created_at, lang, true))}</p>

      {order.status === "pending" && !order.paid_at && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="flex items-center gap-2 font-medium text-amber-900"><CreditCard className="size-5" /> {a.awaitingPayment}</p>
          <Link href={`/${lang}/checkout/pay/${order.number}`} className="btn-primary">{a.payNow}</Link>
        </div>
      )}

      {order.status !== "cancelled" && (
        <ol className="card mt-6 flex items-center p-5">
          {FLOW.map((s, i) => (
            <li key={s} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center gap-2 text-xs font-medium">
                <span className={clsx("grid size-8 place-items-center rounded-full border-2", i <= step ? "border-brand-600 bg-brand-600 text-white" : "border-zinc-300 text-zinc-400")}>
                  {i < step ? <Check className="size-4" /> : i + 1}
                </span>
                <span className={clsx("hidden sm:block", i <= step ? "text-zinc-900" : "text-zinc-400")}>{t.status[s]}</span>
              </div>
              {i < FLOW.length - 1 && <span className={clsx("mx-2 h-0.5 flex-1 rounded sm:mb-6", i < step ? "bg-brand-600" : "bg-zinc-200")} />}
            </li>
          ))}
        </ol>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_280px]">
        <div className="card overflow-hidden">
          <ul className="divide-y divide-zinc-100">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-4 px-5 py-4 text-sm">
                <div className="flex-1">
                  {i.product_slug ? <Link href={`/${lang}/products/${i.product_slug}`} className="font-medium hover:text-brand-700">{i.name}</Link> : <p className="font-medium">{i.name}</p>}
                  <p className="font-mono text-xs text-zinc-500">{i.sku}</p>
                </div>
                <span className="text-zinc-500">{formatPrice(i.unit_price, lang)} × {i.quantity}</span>
                <span className="w-24 text-right font-semibold">{formatPrice(i.line_total, lang)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-4 text-sm">
            {[[t.cart.subtotal, order.subtotal], [t.cart.shipping, order.shipping], [t.checkout.tps, order.tax_tps], [t.checkout.tvq, order.tax_tvq]].map(([l, v]) => (
              <div key={l} className="flex justify-between"><dt className="text-zinc-500">{l}</dt><dd>{formatPrice(v, lang)}</dd></div>
            ))}
            <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-bold"><dt>{t.cart.total}</dt><dd>{formatPrice(order.total, lang)}</dd></div>
          </dl>
        </div>
        <div className="space-y-4">
          <div className="card p-5 text-sm">
            <p className="mb-2 flex items-center gap-2 font-semibold"><MapPin className="size-4 text-brand-600" /> {t.admin.orders.shipping}</p>
            <p className="leading-relaxed text-zinc-600">{order.customer_name}<br />{order.company && <>{order.company}<br /></>}{order.address}<br />{order.city}, {order.province} {order.postal_code}</p>
          </div>
          {order.paid_at && (
            <div className="card p-5 text-sm">
              <p className="mb-1 flex items-center gap-2 font-semibold"><CreditCard className="size-4 text-brand-600" /> {t.status.paid}</p>
              <p className="text-zinc-600">{order.card_last4 ? a.paidWith(order.card_brand.toUpperCase(), order.card_last4) : formatDate(order.paid_at, lang, true)}</p>
              {order.refunded_at && <p className="mt-2 flex items-center gap-1.5 text-amber-700"><RotateCcw className="size-3.5" /> {a.refunded} · {formatDate(order.refunded_at, lang)}</p>}
            </div>
          )}
          {order.tracking_number && (
            <div className="card p-5 text-sm">
              <p className="mb-1 flex items-center gap-2 font-semibold"><Truck className="size-4 text-brand-600" /> {a.tracking}</p>
              <p className="font-mono">{order.tracking_number}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
