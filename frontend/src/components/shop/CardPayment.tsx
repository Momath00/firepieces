"use client";

import { CardCvcElement, CardExpiryElement, CardNumberElement, Elements, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe, type StripeCardNumberElementOptions } from "@stripe/stripe-js";
import { AlertCircle, CreditCard, Loader2, Lock, ShieldCheck, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { TextField } from "@/components/ui/FormField";
import { useI18n } from "@/i18n/I18nProvider";
import { formatPrice } from "@/lib/format";
import type { PaymentSession } from "@/lib/types";

const stripeCache = new Map<string, Promise<Stripe | null>>();
const getStripe = (key: string) => {
  if (!stripeCache.has(key)) stripeCache.set(key, loadStripe(key));
  return stripeCache.get(key)!;
};

const STYLE: StripeCardNumberElementOptions["style"] = {
  base: {
    fontSize: "16px",
    color: "#18181b",
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
    "::placeholder": { color: "#a1a1aa" },
    iconColor: "#71717a",
  },
  invalid: { color: "#bf220b", iconColor: "#bf220b" },
};

/** Formulaire de carte de crédit (Stripe Elements). Seule la carte est acceptée. */
export function CardPayment({ session, onPaid }: { session: PaymentSession; onPaid: () => void }) {
  const stripePromise = useMemo(() => getStripe(session.payment.publishable_key), [session.payment.publishable_key]);
  const { lang } = useI18n();
  return (
    <Elements stripe={stripePromise} options={{ locale: lang }}>
      <CardForm session={session} onPaid={onPaid} />
    </Elements>
  );
}

function CardForm({ session, onPaid }: { session: PaymentSession; onPaid: () => void }) {
  const { lang, t } = useI18n();
  const c = t.checkout;
  const stripe = useStripe();
  const elements = useElements();
  const { order, payment } = session;
  const [name, setName] = useState(`${order.first_name} ${order.last_name}`.trim());
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const card = elements?.getElement(CardNumberElement);
    if (!stripe || !card) return;
    setPaying(true);
    setError("");
    const { error: err, paymentIntent } = await stripe.confirmCardPayment(payment.client_secret, {
      payment_method: {
        card,
        billing_details: {
          name,
          email: order.email,
          phone: order.phone || undefined,
          address: { line1: order.address, city: order.city, state: order.province, postal_code: order.postal_code, country: "CA" },
        },
      },
    });
    if (err) {
      setError(err.type === "card_error" || err.type === "validation_error" ? err.message ?? c.paymentFailed : c.paymentFailed);
      setPaying(false);
      return;
    }
    if (paymentIntent && ["succeeded", "processing"].includes(paymentIntent.status)) onPaid();
    else {
      setError(c.paymentFailed);
      setPaying(false);
    }
  };

  const box = "input flex h-12 items-center [&>div]:w-full";
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <p role="alert" className="flex gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">
          <AlertCircle className="size-4 shrink-0 translate-y-0.5" /> {error}
        </p>
      )}
      <TextField name="cardholder" label={c.cardholder} icon={UserRound} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="cc-name" />
      <div>
        <span className="label flex items-center justify-between">
          {c.cardNumber}
          <span className="flex items-center gap-1 text-xs font-normal text-zinc-400"><CreditCard className="size-3.5" /> {c.cardsAccepted}</span>
        </span>
        <div className={box}><CardNumberElement options={{ style: STYLE, showIcon: true, disableLink: true }} /></div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <span className="label">{c.cardExpiry}</span>
          <div className={box}><CardExpiryElement options={{ style: STYLE }} /></div>
        </div>
        <div>
          <span className="label">{c.cardCvc}</span>
          <div className={box}><CardCvcElement options={{ style: STYLE }} /></div>
        </div>
      </div>
      <button className="btn-primary h-12 w-full text-base" disabled={!stripe || paying} aria-busy={paying}>
        {paying ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
        {paying ? c.paying : c.pay(formatPrice(order.total, lang))}
      </button>
      {paying && <PayingOverlay title={c.paying} hint={c.payingHint} amount={formatPrice(order.total, lang)} />}
      <p className="flex items-center justify-center gap-1.5 text-xs text-zinc-500"><ShieldCheck className="size-4 text-emerald-600" /> {c.securedBy}</p>
    </form>
  );
}

/** Écran bloquant pendant la confirmation Stripe : évite les doubles clics et les départs de page. */
function PayingOverlay({ title, hint, amount }: { title: string; hint: string; amount: string }) {
  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed inset-0 z-50 grid place-items-center bg-white/75 px-6 backdrop-blur-sm"
    >
      <div className="flex w-full max-w-xs flex-col items-center rounded-3xl border border-zinc-200 bg-white px-8 py-10 text-center shadow-2xl shadow-zinc-900/10">
        <div className="relative grid size-16 place-items-center">
          <span className="absolute inset-0 rounded-full border-4 border-brand-100" />
          <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-brand-600" />
          <Lock className="size-5 text-brand-600" />
        </div>
        <p className="mt-6 font-display text-lg font-semibold text-zinc-900">{title}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums text-zinc-900">{amount}</p>
        <p className="mt-3 text-sm text-zinc-500">{hint}</p>
      </div>
    </div>
  );
}
