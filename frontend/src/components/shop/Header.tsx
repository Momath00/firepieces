"use client";

import { Menu, Phone, Search, ShoppingCart, Truck, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { LangSwitcher } from "@/components/ui/LangSwitcher";
import { useI18n } from "@/i18n/I18nProvider";
import { useAccount } from "@/store/account";
import { cartCount, useCart } from "@/store/cart";

export function Header() {
  const { lang, t } = useI18n();
  const router = useRouter();
  const items = useCart((s) => s.items);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const { user, status, load } = useAccount();
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (status === "idle") load();
  }, [status, load]);
  const count = mounted ? cartCount(items) : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    router.push(`/${lang}/products${q.trim() ? `?search=${encodeURIComponent(q.trim())}` : ""}`);
  };

  const links = [
    { href: `/${lang}/products`, label: t.nav.shop },
    { href: `/${lang}#categories`, label: t.nav.categories },
    { href: `/${lang}#systems`, label: t.nav.systems },
  ];

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-ink text-xs text-zinc-300">
        <div className="container-page flex h-9 items-center justify-between gap-4">
          <p className="flex items-center gap-2 truncate">
            <Truck className="size-3.5 shrink-0 text-brand-400" /> {t.nav.topbar}
          </p>
          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-1.5 md:flex">
              <Phone className="size-3.5" /> {t.nav.contact}
            </span>
            <Suspense>
              <LangSwitcher dark />
            </Suspense>
          </div>
        </div>
      </div>

      <div className="border-b border-zinc-200/80 bg-white/85 backdrop-blur-xl">
        <div className="container-page flex h-16 items-center gap-6">
          <Logo href={`/${lang}`} />

          <nav className="hidden items-center gap-1 lg:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="btn-ghost px-3 py-2">
                {l.label}
              </Link>
            ))}
          </nav>

          <form onSubmit={submit} className="relative ml-auto hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              className="input rounded-full bg-zinc-100/80 pl-10 border-transparent"
              aria-label={t.common.search}
            />
          </form>

          <Link
            href={user ? `/${lang}/account` : `/${lang}/account/login`}
            className="ml-auto flex h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 md:ml-0"
            aria-label={user ? t.account.myAccount : t.account.signIn}
          >
            {user ? (
              <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-bold text-white uppercase">
                {(user.first_name || user.email)[0]}
              </span>
            ) : (
              <UserRound className="size-5" />
            )}
            <span className="hidden xl:inline">{user ? user.first_name || t.account.myAccount : t.account.signIn}</span>
          </Link>

          <Link
            href={`/${lang}/cart`}
            className="relative grid size-11 place-items-center rounded-full text-zinc-700 transition hover:bg-zinc-100 md:ml-0"
            aria-label={t.nav.cart}
          >
            <ShoppingCart className="size-5" />
            {count > 0 && (
              <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
                {count}
              </span>
            )}
          </Link>

          <button className="grid size-11 place-items-center rounded-full hover:bg-zinc-100 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-zinc-200 bg-white lg:hidden">
            <div className="container-page space-y-3 py-4">
              <form onSubmit={submit} className="relative md:hidden">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.nav.searchPlaceholder} className="input pl-10" />
              </form>
              {links.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 font-medium hover:bg-zinc-100">
                  {l.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
