"use client";

import { AlertCircle, ArrowRight, Building2, ChevronDown, Loader2, Mail, Phone, UserRound } from "lucide-react";
import { PasswordField, PasswordMatch, TextField } from "@/components/ui/FormField";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthShell, PasswordStrength, safeNext } from "@/components/shop/AuthShell";
import { useI18n } from "@/i18n/I18nProvider";
import { ApiError, errorMessages, PUBLIC_API_URL } from "@/lib/api";
import { customerAuth } from "@/lib/customer-api";
import type { Account } from "@/lib/types";
import { useAccount } from "@/store/account";

export default function Page() {
  return <Suspense><Register /></Suspense>;
}

function Register() {
  const { lang, t } = useI18n();
  const a = t.account;
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"), `/${lang}/account`);
  const setUser = useAccount((s) => s.setUser);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password !== confirm) return setErrors([a.passwordMismatch]);
    setLoading(true);
    setErrors([]);
    const body = { ...Object.fromEntries(new FormData(e.currentTarget)), language: lang };
    try {
      const res = await fetch(`${PUBLIC_API_URL}/api/auth/register/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept-Language": lang },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new ApiError(res.status, data);
      customerAuth.set(data.access, data.refresh);
      setUser(data.user as Account);
      router.replace(`/${lang}/account/verify?next=${encodeURIComponent(next)}`);
    } catch (err) {
      const msgs = errorMessages(err).map((m) => (m === "email_taken" ? a.emailTaken : m === "password_mismatch" ? a.passwordMismatch : m));
      setErrors(msgs.length ? msgs : [t.common.error]);
      setLoading(false);
    }
  };

  return (
    <AuthShell mode="register" next={next} title={a.registerTitle} subtitle={a.registerSubtitle}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5 [&_input.input]:h-12 [&_input.input]:text-base">
        {errors.length > 0 && (
          <div role="alert" className="flex gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700 col-span-2">
            <AlertCircle className="size-4 shrink-0 translate-y-0.5" />
            <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        )}
        <TextField name="first_name" label={a.firstName} icon={UserRound} required autoComplete="given-name" />
        <TextField name="last_name" label={a.lastName} icon={UserRound} required autoComplete="family-name" />
        <TextField name="email" type="email" label={a.email} icon={Mail} required autoComplete="email" placeholder={a.emailPlaceholder} className="col-span-2" />
        <PasswordField
          name="password" label={a.password} required minLength={8} autoComplete="new-password" className="col-span-2"
          value={password} onChange={(e) => setPassword(e.target.value)}
          hint={<PasswordStrength password={password} />}
        />
        <PasswordField
          name="password_confirm" label={a.confirmPassword} required autoComplete="new-password" className="col-span-2"
          value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={!!confirm && confirm !== password}
          hint={<PasswordMatch password={password} confirm={confirm} />}
        />

        <details className="group rounded-2xl border border-zinc-200 bg-zinc-50/60 col-span-2 open:bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3.5 text-sm font-medium text-zinc-700 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2"><Building2 className="size-4 text-zinc-400" /> {a.optionalInfo} <span className="font-normal text-zinc-400">({a.optional})</span></span>
            <ChevronDown className="size-4 text-zinc-400 transition group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 border-t border-zinc-100 p-4 sm:grid-cols-2">
            <TextField name="company" label={a.company} icon={Building2} autoComplete="organization" />
            <TextField name="phone" type="tel" label={a.phone} icon={Phone} autoComplete="tel" />
          </div>
        </details>

        <button className="btn-primary group h-12 w-full text-base shadow-lg shadow-brand-600/25 col-span-2" disabled={loading}>
          {loading ? <Loader2 className="size-5 animate-spin" /> : <>{a.submitRegister} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></>}
        </button>
        <p className="text-center text-xs leading-relaxed text-zinc-400 col-span-2">{a.termsNote}</p>
        <p className="text-center text-sm text-zinc-500 col-span-2">
          {a.haveAccount}{" "}
          <Link href={`/${lang}/account/login?next=${encodeURIComponent(next)}`} replace className="font-semibold text-brand-600 hover:text-brand-700">{a.signIn}</Link>
        </p>
      </form>
    </AuthShell>
  );
}
