"use client";

import clsx from "clsx";
import { ArrowLeft, Building2, Check, CreditCard, ExternalLink, Mail, MapPin, Phone, RotateCcw, StickyNote, Truck, UserRound } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Panel, Skeleton, StatusBadge, STATUS_DOT, useToast } from "@/components/admin/ui";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch } from "@/lib/admin-api";
import { errorMessages } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";

const FLOW: OrderStatus[] = ["pending", "paid", "processing", "shipped", "delivered"];

export default function OrderDetailPage() {
  const { lang, t } = useI18n();
  const o = t.admin.orders;
  const toast = useToast();
  const confirm = useConfirm();
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [tracking, setTracking] = useState("");

  useEffect(() => {
    adminFetch<Order>(`/admin/orders/${id}/`).then((data) => {
      setOrder(data);
      setTracking(data.tracking_number);
    });
  }, [id]);

  if (!order) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96" /></div>;

  const update = async (body: Partial<Order>) => {
    try {
      setOrder(await adminFetch<Order>(`/admin/orders/${id}/`, { method: "PATCH", body: JSON.stringify(body) }));
      toast(o.updated);
    } catch (err) {
      toast(errorMessages(err)[0] ?? t.common.error, "error");
    }
  };

  const changeStatus = async (status: OrderStatus) => {
    if (status === "cancelled") {
      const ok = await confirm({
        title: o.confirmCancel,
        item: order.number,
        message: order.paid_at ? o.refundWarning : o.cancelWarning,
        confirmLabel: o.confirmCancelYes,
      });
      if (!ok) return;
    }
    await update({ status });
  };

  const cancelled = order.status === "cancelled";
  const currentStep = FLOW.indexOf(order.status);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center gap-4">
        <Link href={`/${lang}/admin/orders`} className="grid size-9 place-items-center rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100"><ArrowLeft className="size-4" /></Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-2xl font-bold">{order.number}</h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="text-sm text-zinc-500">{formatDate(order.created_at, lang, true)}</p>
        </div>
      </div>

      {/* Progression */}
      {!cancelled && (
        <div className="card mb-6 p-5">
          <ol className="flex items-center">
            {FLOW.map((s, i) => (
              <li key={s} className="flex flex-1 items-center last:flex-none">
                <button
                  onClick={() => update({ status: s })}
                  className="flex flex-col items-center gap-2 text-xs font-medium"
                >
                  <span className={clsx("grid size-9 place-items-center rounded-full border-2 transition", i <= currentStep ? "border-brand-600 bg-brand-600 text-white" : "border-zinc-300 bg-white text-zinc-400 hover:border-zinc-500")}>
                    {i < currentStep ? <Check className="size-4" /> : i + 1}
                  </span>
                  <span className={i <= currentStep ? "text-zinc-900" : "text-zinc-400"}>{t.status[s]}</span>
                </button>
                {i < FLOW.length - 1 && <span className={clsx("mx-2 mb-6 h-0.5 flex-1 rounded", i < currentStep ? "bg-brand-600" : "bg-zinc-200")} />}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Panel title={o.items}>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-zinc-100">
                {order.items.map((i) => (
                  <tr key={i.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-medium">{i.name}</p>
                      <p className="font-mono text-xs text-zinc-500">{i.sku}</p>
                    </td>
                    <td className="px-5 py-3.5 text-zinc-500">{formatPrice(i.unit_price, lang)} × {i.quantity}</td>
                    <td className="px-5 py-3.5 text-right font-semibold">{formatPrice(i.line_total, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="space-y-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-4 text-sm">
              {[
                [t.cart.subtotal, order.subtotal],
                [t.cart.shipping, order.shipping],
                [t.checkout.tps, order.tax_tps],
                [t.checkout.tvq, order.tax_tvq],
              ].map(([l, v]) => (
                <div key={l} className="flex justify-between"><dt className="text-zinc-500">{l}</dt><dd>{formatPrice(v, lang)}</dd></div>
              ))}
              <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-bold"><dt>{t.cart.total}</dt><dd>{formatPrice(order.total, lang)}</dd></div>
            </dl>
          </Panel>

          {order.notes && (
            <Panel title={o.notes}>
              <p className="flex gap-3 p-5 text-sm text-zinc-600"><StickyNote className="size-4 shrink-0 text-amber-500" />{order.notes}</p>
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          <Panel title={o.updateStatus}>
            <div className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-2">
                {[...FLOW, "cancelled" as const].map((s) => (
                  <button
                    key={s}
                    disabled={cancelled}
                    onClick={() => changeStatus(s)}
                    className={clsx(
                      "flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-medium transition disabled:opacity-50",
                      order.status === s ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 hover:border-zinc-400",
                    )}
                  >
                    <span className={clsx("size-2 rounded-full", STATUS_DOT[s])} /> {t.status[s]}
                  </button>
                ))}
              </div>
              <p className="text-xs text-zinc-500">{o.cancelWarning}</p>
              <div className="border-t border-zinc-100 pt-4">
                <label className="label flex items-center gap-2"><Truck className="size-4" /> {o.tracking}</label>
                <div className="flex gap-2">
                  <input className="input font-mono" value={tracking} onChange={(e) => setTracking(e.target.value)} />
                  <button className="btn-dark shrink-0" onClick={() => update({ tracking_number: tracking })}>{t.common.save}</button>
                </div>
              </div>
            </div>
          </Panel>

          <Panel title={o.payment}>
            <div className="space-y-2 p-5 text-sm">
              {order.paid_at ? (
                <>
                  <p className="flex items-center gap-2 font-medium text-emerald-700"><CreditCard className="size-4" /> {o.paidOn(formatDate(order.paid_at, lang, true))}</p>
                  {order.card_last4 && <p className="font-mono text-zinc-600">{order.card_brand.toUpperCase()} •••• {order.card_last4}</p>}
                  {order.refunded_at && <p className="flex items-center gap-2 text-amber-700"><RotateCcw className="size-4" /> {o.refundedOn(formatDate(order.refunded_at, lang, true))}</p>}
                </>
              ) : (
                <p className="text-zinc-500">{o.unpaid}</p>
              )}
              {order.payment_error && !order.paid_at && <p className="text-brand-700">{o.lastError} : {order.payment_error}</p>}
              {order.payment_intent_id && (
                <a href={`https://dashboard.stripe.com/payments/${order.payment_intent_id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-brand-600">
                  <ExternalLink className="size-3.5" /> {o.stripe} · <span className="font-mono">{order.payment_intent_id}</span>
                </a>
              )}
            </div>
          </Panel>

          <Panel title={o.customer}>
            <div className="space-y-3 p-5 text-sm">
              <p className="text-base font-semibold">{order.customer_name}</p>
              {order.customer_id && (
                <Link href={`/${lang}/admin/customers/${order.customer_id}`} className="flex items-center gap-2 font-medium text-brand-600 hover:text-brand-700"><UserRound className="size-4" />{o.viewCustomer}</Link>
              )}
              {order.company && <p className="flex items-center gap-2 text-zinc-600"><Building2 className="size-4 text-zinc-400" />{order.company}</p>}
              <a href={`mailto:${order.email}`} className="flex items-center gap-2 text-zinc-600 hover:text-brand-600"><Mail className="size-4 text-zinc-400" />{order.email}</a>
              {order.phone && <a href={`tel:${order.phone}`} className="flex items-center gap-2 text-zinc-600 hover:text-brand-600"><Phone className="size-4 text-zinc-400" />{order.phone}</a>}
            </div>
          </Panel>

          <Panel title={o.shipping}>
            <p className="flex gap-2 p-5 text-sm leading-relaxed text-zinc-600">
              <MapPin className="mt-0.5 size-4 shrink-0 text-zinc-400" />
              <span>{order.address}<br />{order.city}, {order.province} {order.postal_code}<br />{order.country}</span>
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
