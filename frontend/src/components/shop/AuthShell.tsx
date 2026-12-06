"use client";

import clsx from "clsx";
import { Check, CheckCircle2, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { useI18n } from "@/i18n/I18nProvider";

type Mode = "login" | "register";

/** Mise en page moderne connexion / inscription : panneau de marque + formulaire, responsive. */
export function AuthShell({
  mode, next, title, subtitle, children,
}: { mode: Mode; next: string; title: string; subtitle: string; children: React.ReactNode }) {
  const { lang, t } = useI18n();
  const a = t.account;
  const q = `?next=${encodeURIComponent(next)}`;
  const fromCheckout = next.includes("/checkout");

  return (
    <div className="relative overflow-hidden">
      {/* halo décoratif */}
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 size-[640px] -translate-x-1/2 rounded-full bg-brand-500/10 blur-3xl" />

      <div className="container-page relative py-6 sm:py-10 lg:py-14">
        <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[2rem] border border-zinc-200/80 bg-white shadow-2xl shadow-zinc-900/10 lg:grid-cols-[1.05fr_1fr]">
          <BrandPanel />

          <div className="flex flex-col px-5 py-7 sm:px-10 sm:py-10 lg:px-14 lg:py-12">
            {/* Bandeau compact en mobile */}
            <div className="mb-6 flex items-center gap-3 lg:hidden">
              <LogoMark size={40} />
              <div>
                <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">{a.authEyebrow}</p>
                <p className="text-sm text-zinc-500">{a.benefits[0]}</p>
              </div>
            </div>

            {/* Onglets Connexion / Inscription */}
            <nav className="grid grid-cols-2 rounded-2xl bg-zinc-100 p-1 text-sm font-semibold" aria-label={a.myAccount}>
              {(["login", "register"] as const).map((m) => (
                <Link
                  key={m}
                  href={`/${lang}/account/${m}${q}`}
                  replace
                  aria-current={mode === m ? "page" : undefined}
                  className={clsx(
                    "rounded-xl px-3 py-2.5 text-center transition",
                    mode === m ? "bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-900/5" : "text-zinc-500 hover:text-zinc-800",
                  )}
                >
                  {m === "login" ? a.signIn : a.signUp}
                </Link>
              ))}
            </nav>

            {fromCheckout && <Steps current={0} />}

            <header className="mt-7">
              <h1 className="font-display text-[1.75rem] leading-tight font-bold tracking-tight sm:text-4xl">{title}</h1>
              <p className="mt-2 text-zinc-500">{subtitle}</p>
            </header>

            <div className="mt-7 flex-1">{children}</div>

            <p className="mt-8 flex items-center justify-center gap-2 border-t border-zinc-100 pt-5 text-xs text-zinc-400">
              <ShieldCheck className="size-4 text-emerald-500" /> {a.secureLogin}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function BrandPanel() {
  const { t } = useI18n();
  const a = t.account;
  return (
    <aside className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col">
      <div aria-hidden className="bg-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_75%)]" />
      <div aria-hidden className="absolute -right-32 -bottom-32 size-[420px] rounded-full bg-brand-600/40 blur-[110px]" />
      <div aria-hidden className="absolute top-1/3 -left-20 size-64 rounded-full bg-orange-400/10 blur-3xl" />

      <div className="relative flex items-center gap-3">
        <LogoMark size={44} />
        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-300 backdrop-blur">{a.authEyebrow}</span>
      </div>

      <div className="relative my-auto pt-12">
        <h2 className="font-display text-4xl leading-[1.1] font-bold tracking-tight xl:text-[2.75rem]">{a.authHeadline}</h2>
        <p className="mt-4 max-w-md text-zinc-400">{a.authText}</p>

        {/* Carte « commande » flottante */}
        <div className="mt-10 max-w-sm rotate-[-1.5deg] rounded-2xl border border-white/10 bg-white/[0.06] p-4 shadow-2xl shadow-black/40 backdrop-blur-md transition duration-500 hover:rotate-0">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300"><Truck className="size-5" /></span>
            <div className="flex-1">
              <p className="text-sm font-semibold">{a.authCardTitle}</p>
              <p className="text-xs text-emerald-300">{a.authCardStatus}</p>
            </div>
            <PackageCheck className="size-5 text-zinc-500" />
          </div>
          <div className="mt-4 flex gap-1.5">
            {[0, 1, 2, 3].map((i) => <span key={i} className={clsx("h-1.5 flex-1 rounded-full", i < 3 ? "bg-emerald-400" : "bg-white/15")} />)}
          </div>
        </div>

        <ul className="mt-10 space-y-3">
          {a.benefits.map((b) => (
            <li key={b} className="flex items-center gap-3 text-sm text-zinc-300">
              <CheckCircle2 className="size-5 shrink-0 text-brand-400" /> {b}
            </li>
          ))}
        </ul>

        <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-8">
          {a.authStats.map((s) => (
            <div key={s.label}>
              <dt className="sr-only">{s.label}</dt>
              <dd className="font-display text-2xl font-bold">{s.value}</dd>
              <dd className="text-xs text-zinc-400">{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </aside>
  );
}

/** Étapes affichées quand on vient du panier : Compte → Vérification → Paiement. */
function Steps({ current }: { current: number }) {
  const { t } = useI18n();
  const s = t.account.steps;
  const labels = [s.account, s.verify, s.payment];
  return (
    <ol className="mt-6 flex items-center gap-2 text-xs font-medium">
      {labels.map((l, i) => (
        <li key={l} className="flex flex-1 items-center gap-2">
          <span className={clsx(
            "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
            i < current ? "bg-emerald-500 text-white" : i === current ? "bg-brand-600 text-white ring-4 ring-brand-100" : "bg-zinc-100 text-zinc-400",
          )}>
            {i < current ? <Check className="size-3.5" /> : i + 1}
          </span>
          <span className={i === current ? "text-zinc-900" : "text-zinc-400"}>{l}</span>
          {i < labels.length - 1 && <span className="h-px flex-1 bg-zinc-200" />}
        </li>
      ))}
    </ol>
  );
}

/** Indicateur de robustesse du mot de passe (0 à 4). */
export function passwordScore(pwd: string) {
  if (!pwd) return 0;
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 12) score++;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
  if (/\d/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score++;
  if (/^\d+$/.test(pwd)) score = Math.min(score, 1);
  return Math.min(score, 4);
}

export function PasswordStrength({ password }: { password: string }) {
  const { t } = useI18n();
  const st = t.account.strength;
  if (!password) return <span className="text-zinc-500">{t.account.passwordHint}</span>;
  const score = passwordScore(password);
  const color = ["bg-brand-500", "bg-brand-500", "bg-amber-400", "bg-emerald-400", "bg-emerald-500"][score];
  return (
    <span className="flex items-center gap-3">
      <span className="flex flex-1 gap-1" aria-hidden>
        {[1, 2, 3, 4].map((i) => <span key={i} className={clsx("h-1.5 flex-1 rounded-full transition-colors", i <= score ? color : "bg-zinc-200")} />)}
      </span>
      <span className="w-24 text-right text-zinc-500">{st.levels[score]}</span>
    </span>
  );
}

/** N'accepte qu'un chemin interne comme redirection (évite les redirections ouvertes). */
export function safeNext(next: string | null, fallback: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
