"use client";

import clsx from "clsx";
import { Building2, ChevronRight, KeyRound, LogOut, MailWarning, Package, Phone, ShoppingBag, UserRound } from "lucide-react";
import { PasswordField, PasswordMatch, TextField } from "@/components/ui/FormField";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { StatusBadge, ToastProvider, useToast } from "@/components/admin/ui";
import { useRequireAccount } from "@/components/shop/useRequireAccount";
import { useI18n } from "@/i18n/I18nProvider";
import { errorMessages, type ApiError } from "@/lib/api";
import { customerAuth, customerFetch } from "@/lib/customer-api";
import { formatDate, formatPrice } from "@/lib/format";
import type { Account, Order, Paginated } from "@/lib/types";
import { useAccount } from "@/store/account";

const PROVINCES = ["QC", "ON", "NB", "NS", "PE", "NL", "MB", "SK", "AB", "BC", "YT", "NT", "NU"];
type Tab = "orders" | "profile" | "security";

export default function Page() {
  return <ToastProvider><Suspense><AccountPage /></Suspense></ToastProvider>;
}

function AccountPage() {
  const { lang, t } = useI18n();
  const a = t.account;
  const user = useRequireAccount();
  const logout = useAccount((s) => s.logout);
  const router = useRouter();
  const params = useSearchParams();
  const tab = (params.get("tab") as Tab) || "orders";

  if (!user) return <div className="container-page py-24 text-center text-zinc-400">{t.common.loading}</div>;

  const tabs: { key: Tab; label: string; icon: typeof Package }[] = [
    { key: "orders", label: a.tabs.orders, icon: ShoppingBag },
    { key: "profile", label: a.tabs.profile, icon: UserRound },
    { key: "security", label: a.tabs.security, icon: KeyRound },
  ];

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 font-display text-xl font-bold text-white uppercase shadow-lg shadow-brand-600/20">
            {(user.first_name || user.email)[0]}
          </span>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">{a.hello(user.first_name || user.email)}</h1>
            <p className="text-sm text-zinc-500">{a.signedInAs(user.email)}{user.company && ` · ${user.company}`}</p>
          </div>
        </div>
        <button className="btn-outline" onClick={() => { logout(); router.replace(`/${lang}`); }}>
          <LogOut className="size-4" /> {a.logout}
        </button>
      </div>

      {!user.email_verified && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
          <p className="flex items-center gap-2 text-sm font-medium text-amber-900"><MailWarning className="size-5" /> {a.notVerifiedBanner}</p>
          <Link href={`/${lang}/account/verify?next=/${lang}/account`} className="btn-primary px-4 py-2 text-sm">{a.verifyNow}</Link>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {tabs.map(({ key, label, icon: Icon }) => (
            <Link
              key={key}
              href={`?tab=${key}`}
              className={clsx(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition",
                tab === key ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100",
              )}
            >
              <Icon className="size-4" /> {label}
            </Link>
          ))}
        </nav>
        <section>
          {tab === "orders" && <Orders />}
          {tab === "profile" && <Profile user={user} />}
          {tab === "security" && <Security />}
        </section>
      </div>
    </div>
  );
}

function Orders() {
  const { lang, t } = useI18n();
  const a = t.account;
  const [orders, setOrders] = useState<Order[] | null>(null);
  useEffect(() => {
    customerFetch<Paginated<Order>>("/auth/orders/").then((d) => setOrders(d.results)).catch(() => setOrders([]));
  }, []);

  if (!orders) return <div className="card h-40 animate-pulse" />;
  if (!orders.length) {
    return (
      <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
        <Package className="size-12 text-zinc-300" />
        <p className="text-zinc-500">{a.noOrders}</p>
        <Link href={`/${lang}/products`} className="btn-primary mt-2">{a.startShopping}</Link>
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/${lang}/account/orders/${o.number}`} className="card group flex flex-wrap items-center gap-4 p-5 transition hover:border-zinc-300 hover:shadow-md">
            <div className="min-w-40 flex-1">
              <p className="font-mono font-semibold">{o.number}</p>
              <p className="text-sm text-zinc-500">{a.orderPlaced(formatDate(o.created_at, lang))} · {a.items(o.items.reduce((n, i) => n + i.quantity, 0))}</p>
            </div>
            <StatusBadge status={o.status} />
            <p className="w-28 text-right font-semibold">{formatPrice(o.total, lang)}</p>
            <ChevronRight className="size-4 text-zinc-400 transition group-hover:translate-x-0.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Profile({ user }: { user: Account }) {
  const { lang, t } = useI18n();
  const a = t.account;
  const c = t.checkout;
  const toast = useToast();
  const setUser = useAccount((s) => s.setUser);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      setUser(await customerFetch<Account>("/auth/me/", { method: "PATCH", lang, body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))) }));
      toast(a.profileSaved);
    } catch (err) {
      toast(errorMessages(err)[0] ?? t.common.error, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset className="card grid gap-4 p-6 sm:grid-cols-2">
        <legend className="sr-only">{a.contactInfo}</legend>
        <h2 className="font-semibold sm:col-span-2">{a.contactInfo}</h2>
        <TextField name="first_name" label={a.firstName} icon={UserRound} defaultValue={user.first_name} required />
        <TextField name="last_name" label={a.lastName} icon={UserRound} defaultValue={user.last_name} required />
        <TextField name="company" label={a.company} icon={Building2} defaultValue={user.company} />
        <TextField name="phone" label={a.phone} icon={Phone} defaultValue={user.phone} type="tel" />
        <div>
          <label className="label" htmlFor="language">{a.preferredLanguage}</label>
          <select id="language" name="language" className="input" defaultValue={user.language}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </div>
      </fieldset>
      <fieldset className="card grid gap-4 p-6 sm:grid-cols-6">
        <h2 className="font-semibold sm:col-span-6">{a.defaultAddress}</h2>
        <Field name="address" label={c.address} defaultValue={user.address} className="sm:col-span-6" />
        <Field name="city" label={c.city} defaultValue={user.city} className="sm:col-span-3" />
        <div className="sm:col-span-1">
          <label className="label" htmlFor="province">{c.province}</label>
          <select id="province" name="province" className="input" defaultValue={user.province || "QC"}>
            {PROVINCES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
        <Field name="postal_code" label={c.postalCode} defaultValue={user.postal_code} className="sm:col-span-2" />
      </fieldset>
      <button className="btn-primary" disabled={saving}>{saving ? t.common.loading : t.common.save}</button>
    </form>
  );
}

function Security() {
  const { lang, t } = useI18n();
  const a = t.account;
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [pwd, setPwd] = useState("");
  const [confirm, setConfirm] = useState("");

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (pwd !== confirm) return toast(a.passwordMismatch, "error");
    setSaving(true);
    try {
      const tokens = await customerFetch<{ access: string; refresh: string }>("/auth/password/", {
        method: "POST", lang, body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      customerAuth.set(tokens.access, tokens.refresh);
      form.reset();
      setPwd("");
      setConfirm("");
      toast(a.passwordChanged);
    } catch (err) {
      const msgs = errorMessages(err as ApiError).map((m) => (m === "wrong_password" ? a.wrongPassword : m === "password_mismatch" ? a.passwordMismatch : m));
      toast(msgs[0] ?? t.common.error, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="card max-w-lg space-y-4 p-6">
      <h2 className="font-semibold">{a.changePassword}</h2>
      <PasswordField name="current_password" label={a.currentPassword} required autoComplete="current-password" />
      <PasswordField
        name="new_password" label={a.newPassword} required minLength={8} autoComplete="new-password"
        value={pwd} onChange={(e) => setPwd(e.target.value)} hint={<span className="text-zinc-500">{a.passwordHint}</span>}
      />
      <PasswordField
        name="new_password_confirm" label={a.confirmNewPassword} required autoComplete="new-password"
        value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={!!confirm && confirm !== pwd}
        hint={<PasswordMatch password={pwd} confirm={confirm} />}
      />
      <button className="btn-primary" disabled={saving}>{saving ? t.common.loading : t.common.save}</button>
    </form>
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
