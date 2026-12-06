"use client";

import { CheckCircle2, MailCheck, RotateCw } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { safeNext } from "@/components/shop/AuthShell";
import { useRequireAccount } from "@/components/shop/useRequireAccount";
import { CodeInput } from "@/components/ui/CodeInput";
import { useI18n } from "@/i18n/I18nProvider";
import { ApiError } from "@/lib/api";
import { customerFetch } from "@/lib/customer-api";
import type { Account } from "@/lib/types";
import { useAccount } from "@/store/account";

const LENGTH = 6;

export default function Page() {
  return <Suspense><Verify /></Suspense>;
}

function Verify() {
  const { lang, t } = useI18n();
  const a = t.account;
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"), `/${lang}/account`);
  const user = useRequireAccount();
  const setUser = useAccount((s) => s.setUser);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [cooldown, setCooldown] = useState(60);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  useEffect(() => {
    if (user?.email_verified && !done) router.replace(next);
  }, [user, done, next, router]);

  const submit = async (value = code) => {
    if (value.length !== LENGTH || busy) return;
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const u = await customerFetch<Account>("/auth/verify-email/", { method: "POST", body: JSON.stringify({ code: value }) });
      setDone(true);
      setUser(u);
      setTimeout(() => router.replace(next), 1200);
    } catch (err) {
      const data = (err instanceof ApiError ? err.data : {}) as { code?: string[]; attempts_left?: number };
      const key = data.code?.[0] ?? "";
      setError([a.codeErrors[key] ?? t.common.error, data.attempts_left ? a.attemptsLeft(data.attempts_left) : ""].join(" "));
      setCode("");
      setBusy(false);
    }
  };

  const resend = async () => {
    setError("");
    setInfo("");
    try {
      await customerFetch("/auth/verify-email/resend/", { method: "POST" });
      setInfo(a.verifySent);
      setCooldown(60);
    } catch (err) {
      const data = (err instanceof ApiError ? err.data : {}) as { detail?: string; retry_after?: number };
      setError(a.codeErrors[data.detail ?? ""] ?? t.common.error);
      if (data.retry_after) setCooldown(data.retry_after);
    }
  };

  if (!user) return <div className="container-page py-24 text-center text-zinc-400">{t.common.loading}</div>;

  return (
    <div className="container-page py-16">
      <div className="card mx-auto max-w-lg p-8 text-center sm:p-12">
        {done ? (
          <div className="animate-[fade_.3s_ease]">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/50"><CheckCircle2 className="size-8 text-emerald-600" /></span>
            <h1 className="mt-6 font-display text-3xl font-bold">{a.verified}</h1>
          </div>
        ) : (
          <>
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><MailCheck className="size-6" /></span>
            <h1 className="mt-6 font-display text-3xl font-bold">{a.verifyTitle}</h1>
            <p className="mt-3 text-zinc-500">{a.verifySubtitle(user.email)}</p>
            <form className="mt-8 space-y-6" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <CodeInput
                label={a.verifyCode}
                value={code}
                invalid={!!error}
                disabled={busy}
                onChange={(v) => { setCode(v); setError(""); if (v.length === LENGTH) submit(v); }}
              />
              <p aria-live="polite" className="min-h-5 text-sm">
                {error && <span className="text-brand-600">{error}</span>}
                {info && <span className="text-emerald-600">{info}</span>}
              </p>
              <button className="btn-primary h-12 w-full text-base" disabled={busy || code.length !== LENGTH}>
                {busy ? t.common.loading : a.verifySubmit}
              </button>
            </form>
            <button
              type="button"
              onClick={resend}
              disabled={cooldown > 0}
              className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700 disabled:text-zinc-400"
            >
              <RotateCw className="size-4" /> {cooldown > 0 ? a.verifyResendIn(cooldown) : a.verifyResend}
            </button>
            <p className="mt-4 text-xs text-zinc-400">{a.verifyHint}</p>
          </>
        )}
      </div>
    </div>
  );
}
