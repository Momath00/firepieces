"use client";

import { AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CardPayment } from "@/components/shop/CardPayment";
import { useRequireAccount } from "@/components/shop/useRequireAccount";
import { useI18n } from "@/i18n/I18nProvider";
import { customerFetch } from "@/lib/customer-api";
import { formatPrice } from "@/lib/format";
import { paymentErrors } from "@/lib/payment-errors";
import type { PaymentSession } from "@/lib/types";
import { useCart } from "@/store/cart";

export default function PayPage() {
  const { lang, t } = useI18n();
  const c = t.checkout;
  const router = useRouter();
  const user = useRequireAccount();
  const clearCart = useCart((s) => s.clear);
  const { number } = useParams<{ number: string }>();
  const [session, setSession] = useState<PaymentSession | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    customerFetch<PaymentSession>(`/auth/orders/${number}/pay/`, { method: "POST", lang })
      .then(setSession)
      .catch((err) => setErrors(paymentErrors(err, t)));
  }, [user, number, lang, t]);

  const onPaid = () => {
    clearCart();
    router.replace(`/${lang}/checkout/success?order=${number}`);
  };

  if (errors.length) {
    return (
      <div className="container-page py-20">
        <div className="card mx-auto max-w-lg p-8 text-center">
          <AlertCircle className="mx-auto size-10 text-brand-500" />
          <ul className="mt-4 space-y-1 text-zinc-600">{errors.map((m) => <li key={m}>{m}</li>)}</ul>
          <Link href={`/${lang}/account/orders/${number}`} className="btn-outline mt-6">{t.account.viewOrder}</Link>
        </div>
      </div>
    );
  }
  if (!session) return <div className="container-page py-24 text-center text-zinc-400">{t.common.loading}</div>;
  const o = session.order;

  return (
    <div className="container-page py-10">
      <Link href={`/${lang}/checkout`} className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900"><ArrowLeft className="size-4" /> {c.editOrder}</Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_380px]">
        <section className="card p-6 sm:p-8">
          <h1 className="font-display text-3xl font-bold tracking-tight">{c.paymentTitle}</h1>
          <p className="mt-2 mb-8 text-sm text-zinc-500">{c.paymentSubtitle(o.number)}</p>
          <CardPayment session={session} onPaid={onPaid} />
        </section>
        <aside className="card h-fit p-6">
          <h2 className="font-semibold">{c.summary}</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {o.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3">
                <span className="text-zinc-600">{i.quantity} × {i.name}</span>
                <span className="font-medium whitespace-nowrap">{formatPrice(i.line_total, lang)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-zinc-200 pt-4 text-sm">
            {[[t.cart.subtotal, o.subtotal], [t.cart.shipping, o.shipping], [c.tps, o.tax_tps], [c.tvq, o.tax_tvq]].map(([l, v]) => (
              <div key={l} className="flex justify-between"><dt className="text-zinc-500">{l}</dt><dd>{formatPrice(v, lang)}</dd></div>
            ))}
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-bold"><dt>{t.cart.total}</dt><dd>{formatPrice(o.total, lang)}</dd></div>
          </dl>
          <p className="mt-4 border-t border-zinc-100 pt-4 text-xs leading-relaxed text-zinc-500">
            {o.customer_name}<br />{o.address}<br />{o.city}, {o.province} {o.postal_code}
          </p>
        </aside>
      </div>
    </div>
  );
}
