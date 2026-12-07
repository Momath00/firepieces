"use client";

import { ApiError } from "@/lib/api";
import { AlertCircle, ArrowRight, Loader2, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthShell, safeNext } from "@/components/shop/AuthShell";
import { PasswordField, TextField } from "@/components/ui/FormField";
import { useI18n } from "@/i18n/I18nProvider";
import { customerAuth } from "@/lib/customer-api";
import { useAccount } from "@/store/account";

export default function Page() {
  return <Suspense><Login /></Suspense>;
}

function Login() {
  const { lang, t } = useI18n();
  const a = t.account;
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"), `/${lang}/account`);
  const load = useAccount((s) => s.load);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true);
    setError("");
    try {
      await customerAuth.login(String(f.get("email")).trim().toLowerCase(), String(f.get("password")));
      await load();
      router.replace(next);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? a.tooManyAttempts : a.invalid);
      setLoading(false);
    }
  };

  return (
    <AuthShell mode="login" next={next} title={a.welcomeBack} subtitle={a.loginSubtitle}>
      <form onSubmit={submit} className="space-y-5 [&_input.input]:h-12 [&_input.input]:text-base">
        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700">
            <AlertCircle className="size-4 shrink-0" /> {error}
          </p>
        )}
        <TextField name="email" type="email" label={a.email} icon={Mail} required autoComplete="email" autoFocus placeholder={a.emailPlaceholder} />
        <PasswordField name="password" label={a.password} required autoComplete="current-password" />
        <button className="btn-primary group h-12 w-full text-base shadow-lg shadow-brand-600/25" disabled={loading}>
          {loading ? <Loader2 className="size-5 animate-spin" /> : <>{a.submitLogin} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></>}
        </button>
        <p className="text-center text-sm text-zinc-500">
          {a.noAccount}{" "}
          <Link href={`/${lang}/account/register?next=${encodeURIComponent(next)}`} replace className="font-semibold text-brand-600 hover:text-brand-700">{a.signUp}</Link>
        </p>
      </form>
    </AuthShell>
  );
}
