"use client";

import { AlertCircle, Lock, LogIn, MailCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ProductImage } from "@/components/shop/ProductImage";
import { useI18n } from "@/i18n/I18nProvider";
import { shop } from "@/lib/api";
import { paymentErrors } from "@/lib/payment-errors";
import { formatPrice } from "@/lib/format";
import type { PaymentSession, Totals } from "@/lib/types";
import { customerFetch } from "@/lib/customer-api";
import { useAccount } from "@/store/account";
import { useCart } from "@/store/cart";

const PROVINCES = ["QC", "ON", "NB", "NS", "PE", "NL", "MB", "SK", "AB", "BC", "YT", "NT", "NU"];

export default function CheckoutPage() {
  const { lang, t } = useI18n();
  const router = useRouter();
  const { items } = useCart();
  const [mounted, setMounted] = useState(false);
  const [province, setProvince] = useState("QC");
  const [totals, setTotals] = useState<Totals | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [saveAddress, setSaveAddress] = useState(true);
  const { user, status, load, setUser } = useAccount();
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (status === "idle") load();
  }, [status, load]);
  useEffect(() => {
    if (user?.province) setProvince(user.province);
  }, [user]);

  const lines = useMemo(() => items.map((i) => ({ product_id: i.id, quantity: i.quantity })), [items]);

  useEffect(() => {
    if (!lines.length) return;
    shop.quote(lines, province).then(setTotals).catch(() => setTotals(null));
  }, [lines, province]);

  if (!mounted || status === "idle" || status === "loading") return <div className="container-page py-20 text-zinc-400">{t.common.loading}</div>;
  if (!items.length) {
    return (
      <div className="container-page py-28 text-center">
        <p className="text-zinc-500">{t.cart.empty}</p>
        <Link href={`/${lang}/products`} className="btn-primary mt-6">{t.cart.continue}</Link>
      </div>
    );
  }

  // Un compte est obligatoire pour commander
  if (!user) {
    const next = encodeURIComponent(`/${lang}/checkout`);
    return (
      <div className="container-page py-16">
        <div className="card mx-auto max-w-xl p-8 text-center sm:p-12">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Lock className="size-6" /></span>
          <h1 className="mt-6 font-display text-3xl font-bold">{t.account.checkoutGateTitle}</h1>
          <p className="mt-3 text-zinc-500">{t.account.checkoutGateText}</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <Link href={`/${lang}/account/register?next=${next}`} className="btn-primary h-12"><UserPlus className="size-4" /> {t.account.signUp}</Link>
            <Link href={`/${lang}/account/login?next=${next}`} className="btn-outline h-12"><LogIn className="size-4" /> {t.account.signIn}</Link>
          </div>
          <Link href={`/${lang}/cart`} className="mt-6 inline-block text-sm text-zinc-500 hover:text-zinc-900">← {t.cart.title}</Link>
        </div>
      </div>
    );
  }

  // Courriel vérifié obligatoire
  if (!user.email_verified) {
    return (
      <div className="container-page py-16">
        <div className="card mx-auto max-w-xl p-8 text-center sm:p-12">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><MailCheck className="size-6" /></span>
          <h1 className="mt-6 font-display text-3xl font-bold">{t.checkout.verifyFirst}</h1>
          <p className="mt-3 text-zinc-500">{t.checkout.verifyFirstText}</p>
          <Link href={`/${lang}/account/verify?next=${encodeURIComponent(`/${lang}/checkout`)}`} className="btn-primary mt-8 h-12">{t.account.verifyNow}</Link>
        </div>
      </div>
    );
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSending(true);
    setErrors([]);
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const { order } = await customerFetch<PaymentSession>("/orders/", { method: "POST", lang, body: JSON.stringify({ ...form, items: lines }) });
      if (saveAddress) {
        const { address, city, province: prov, postal_code, phone, company } = form;
        customerFetch<typeof user>("/auth/me/", { method: "PATCH", body: JSON.stringify({ address, city, province: prov, postal_code, phone, company }) })
          .then(setUser)
          .catch(() => {});
      }
      router.push(`/${lang}/checkout/pay/${order.number}`);
    } catch (err) {
      setErrors(paymentErrors(err, t));
      setSending(false);
    }
  };

  return (
    <div className="container-page py-10">
      <h1 className="font-display text-4xl font-bold tracking-tight">{t.checkout.title}</h1>
      <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {errors.length > 0 && (
            <div className="flex gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
              <AlertCircle className="size-5 shrink-0" />
              <ul className="space-y-1">{errors.map((m) => <li key={m}>{m}</li>)}</ul>
            </div>
          )}

          <fieldset className="card p-6">
            <legend className="sr-only">{t.checkout.contact}</legend>
            <h2 className="mb-5 font-semibold">{t.checkout.contact}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="first_name" label={t.checkout.firstName} required autoComplete="given-name" defaultValue={user.first_name} />
              <Field name="last_name" label={t.checkout.lastName} required autoComplete="family-name" defaultValue={user.last_name} />
              <Field name="email" type="email" label={t.checkout.email} required autoComplete="email" defaultValue={user.email} />
              <Field name="phone" type="tel" label={t.checkout.phone} autoComplete="tel" defaultValue={user.phone} />
              <Field name="company" label={t.checkout.company} className="sm:col-span-2" autoComplete="organization" defaultValue={user.company} />
            </div>
          </fieldset>

          <fieldset className="card p-6">
            <h2 className="mb-5 font-semibold">{t.checkout.shippingAddress}</h2>
            <div className="grid gap-4 sm:grid-cols-6">
              <Field name="address" label={t.checkout.address} required className="sm:col-span-6" autoComplete="street-address" defaultValue={user.address} />
              <Field name="city" label={t.checkout.city} required className="sm:col-span-3" autoComplete="address-level2" defaultValue={user.city} />
              <div className="sm:col-span-1">
                <label className="label" htmlFor="province">{t.checkout.province}</label>
                <select id="province" name="province" className="input" value={province} onChange={(e) => setProvince(e.target.value)}>
                  {PROVINCES.map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <Field name="postal_code" label={t.checkout.postalCode} required className="sm:col-span-2" autoComplete="postal-code" defaultValue={user.postal_code} />
              <input type="hidden" name="country" value="Canada" />
              <label className="flex items-center gap-2.5 text-sm text-zinc-600 sm:col-span-6">
                <input type="checkbox" className="size-4 accent-brand-600" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                {t.account.saveAddress}
              </label>
              <div className="sm:col-span-6">
                <label className="label" htmlFor="notes">{t.checkout.notes}</label>
                <textarea id="notes" name="notes" rows={3} className="input" placeholder={t.checkout.notesPlaceholder} />
              </div>
            </div>
          </fieldset>
        </div>

        <aside className="card h-fit p-6 lg:sticky lg:top-32">
          <h2 className="font-semibold">{t.checkout.summary}</h2>
          <ul className="mt-4 max-h-72 space-y-3 overflow-auto">
            {items.map((i) => (
              <li key={i.id} className="flex items-center gap-3">
                <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-zinc-100">
                  <ProductImage src={i.image} alt={i.name} className="p-1" />
                  <span className="absolute -top-0 -right-0 grid size-5 place-items-center rounded-bl-lg bg-zinc-900 text-[10px] font-bold text-white">{i.quantity}</span>
                </div>
                <p className="line-clamp-2 flex-1 text-sm">{i.name}</p>
                <p className="text-sm font-semibold">{formatPrice(Number(i.price) * i.quantity, lang)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2.5 border-t border-zinc-200 pt-5 text-sm">
            <Row label={t.cart.subtotal} value={totals && formatPrice(totals.subtotal, lang)} />
            <Row label={t.cart.shipping} value={totals && (Number(totals.shipping) === 0 ? t.cart.shippingFree : formatPrice(totals.shipping, lang))} />
            <Row label={t.checkout.tps} value={totals && formatPrice(totals.tax_tps, lang)} />
            {province === "QC" && <Row label={t.checkout.tvq} value={totals && formatPrice(totals.tax_tvq, lang)} />}
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base">
              <dt className="font-semibold">{t.cart.total}</dt>
              <dd className="font-display text-xl font-bold">{totals ? formatPrice(totals.total, lang) : "…"}</dd>
            </div>
          </dl>
          <button className="btn-primary mt-6 h-12 w-full text-base" disabled={sending}>
            <Lock className="size-4" /> {sending ? t.checkout.placing : t.checkout.placeOrder}
          </button>
          <p className="mt-4 text-xs leading-relaxed text-zinc-500">{t.checkout.paymentNote}</p>
        </aside>
      </form>
    </div>
  );
}

function Field({ label, name, className, ...props }: { label: string; name: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} className="input" {...props} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | null | undefined | false }) {
  return (
    <div className="flex justify-between">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="font-medium">{value || "…"}</dd>
    </div>
  );
}
