"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useRequireAccount } from "@/components/shop/useRequireAccount";
import { useI18n } from "@/i18n/I18nProvider";
import { customerFetch } from "@/lib/customer-api";
import type { Order } from "@/lib/types";

export default function Page() {
  return <Suspense><Success /></Suspense>;
}

/** Attend la confirmation du paiement (webhook ou vérification directe auprès de Stripe). */
function Success() {
  const { lang, t } = useI18n();
  const number = useSearchParams().get("order") ?? "";
  const user = useRequireAccount();
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    if (!user || !number) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const o = await customerFetch<Order>(`/auth/orders/${number}/payment/`);
        if (o.paid_at) return setPaid(true);
      } catch {}
      if (++tries < 20) timer = setTimeout(poll, 1500);
    };
    poll();
    return () => clearTimeout(timer);
  }, [user, number]);

  return (
    <div className="container-page flex flex-col items-center py-28 text-center">
      {paid ? (
        <>
          <span className="grid size-20 place-items-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/50">
            <CheckCircle2 className="size-10 text-emerald-600" />
          </span>
          <h1 className="mt-8 font-display text-4xl font-bold">{t.success.title}</h1>
          <p className="mt-3 max-w-md text-zinc-500">{t.success.text(number)}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={`/${lang}/account/orders/${number}`} className="btn-primary">{t.success.viewOrder}</Link>
            <Link href={`/${lang}/products`} className="btn-outline">{t.success.back}</Link>
          </div>
        </>
      ) : (
        <>
          <Loader2 className="size-12 animate-spin text-brand-600" />
          <h1 className="mt-8 font-display text-3xl font-bold">{t.success.processingTitle}</h1>
          <p className="mt-3 max-w-md text-zinc-500">{t.success.processingText}</p>
        </>
      )}
    </div>
  );
}
