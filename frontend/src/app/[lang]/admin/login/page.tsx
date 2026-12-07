"use client";

import { ApiError } from "@/lib/api";
import { AlertCircle, ArrowRight, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { LangSwitcher } from "@/components/ui/LangSwitcher";
import { Logo } from "@/components/ui/Logo";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch, auth } from "@/lib/admin-api";

export default function LoginPage() {
  const { lang, t } = useI18n();
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true);
    setError("");
    try {
      await auth.login(String(f.get("username")), String(f.get("password")));
      const me = await adminFetch<{ is_staff: boolean }>("/auth/me/");
      if (!me.is_staff) {
        auth.clear();
        setError(t.admin.login.notStaff);
        setLoading(false);
        return;
      }
      router.replace(`/${lang}/admin`);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? t.admin.login.tooManyAttempts : t.admin.login.invalid);
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_bottom_left,black,transparent_70%)]" />
        <div className="absolute -right-32 -bottom-32 size-[30rem] rounded-full bg-brand-600/30 blur-3xl" />
        <div className="relative"><Logo href={`/${lang}`} dark suffix={t.admin.brand} /></div>
        <p className="relative max-w-md font-display text-4xl leading-tight font-bold text-white">{t.meta.title.split("—")[1]?.trim()}</p>
      </div>
      <div className="flex flex-col">
        <div className="flex justify-end p-6"><Suspense><LangSwitcher /></Suspense></div>
        <div className="flex flex-1 items-center justify-center px-6 pb-20">
          <form onSubmit={submit} className="w-full max-w-sm">
            <div className="lg:hidden"><Logo href={`/${lang}`} /></div>
            <span className="mt-10 grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 lg:mt-0"><Lock className="size-5" /></span>
            <h1 className="mt-6 font-display text-3xl font-bold">{t.admin.login.title}</h1>
            <p className="mt-2 text-zinc-500">{t.admin.login.subtitle}</p>
            {error && (
              <p className="mt-6 flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-700"><AlertCircle className="size-4" /> {error}</p>
            )}
            <div className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="username">{t.admin.login.username}</label>
                <input id="username" name="username" className="input" required autoComplete="username" autoFocus />
              </div>
              <div>
                <label className="label" htmlFor="password">{t.admin.login.password}</label>
                <input id="password" name="password" type="password" className="input" required autoComplete="current-password" />
              </div>
            </div>
            <button className="btn-primary mt-8 h-12 w-full text-base" disabled={loading}>
              {loading ? t.common.loading : t.admin.login.submit} <ArrowRight className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
