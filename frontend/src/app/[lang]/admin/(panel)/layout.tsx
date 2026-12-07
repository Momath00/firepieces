"use client";

import clsx from "clsx";
import { ExternalLink, LayoutDashboard, LogOut, Menu, Package, Shapes, ShoppingBag, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ToastProvider } from "@/components/admin/ui";
import { LangSwitcher } from "@/components/ui/LangSwitcher";
import { Logo } from "@/components/ui/Logo";
import { useI18n } from "@/i18n/I18nProvider";
import { adminFetch, auth } from "@/lib/admin-api";

type Me = { username: string; email: string; first_name: string; is_staff: boolean };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const logout = () => router.replace(`/${lang}/admin/login`);
    if (!auth.access) return logout();
    adminFetch<Me>("/auth/me/")
      .then((u) => (u.is_staff ? setMe(u) : (auth.clear(), logout())))
      .catch(logout);
    window.addEventListener(auth.LOGOUT_EVENT, logout);
    return () => window.removeEventListener(auth.LOGOUT_EVENT, logout);
  }, [lang, router]);

  useEffect(() => setOpen(false), [pathname]);

  if (!me) {
    return (
      <div className="grid min-h-screen place-items-center bg-zinc-50">
        <div className="size-8 animate-spin rounded-full border-2 border-zinc-300 border-t-brand-600" />
      </div>
    );
  }

  const base = `/${lang}/admin`;
  const nav = [
    { href: base, label: t.admin.nav.dashboard, icon: LayoutDashboard, exact: true },
    { href: `${base}/orders`, label: t.admin.nav.orders, icon: ShoppingBag },
    { href: `${base}/customers`, label: t.admin.nav.customers, icon: Users },
    { href: `${base}/products`, label: t.admin.nav.products, icon: Package },
    { href: `${base}/catalog`, label: t.admin.nav.catalog, icon: Shapes },
  ];

  const sidebar = (
    <div className="flex h-full flex-col bg-ink px-4 py-6 text-zinc-400">
      <div className="px-2"><Logo href={base} dark suffix={t.admin.brand} /></div>
      <nav className="mt-10 flex-1 space-y-1">
        {nav.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                active ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-white",
              )}
            >
              <Icon className={clsx("size-4.5", active && "text-brand-400")} /> {label}
            </Link>
          );
        })}
        <Link href={`/${lang}`} target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-white/5 hover:text-white">
          <ExternalLink className="size-4.5" /> {t.admin.nav.viewShop}
        </Link>
      </nav>
      <div className="space-y-4 border-t border-white/10 pt-5">
        <Suspense><LangSwitcher dark /></Suspense>
        <div className="flex items-center gap-3 px-1">
          <span className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white uppercase">
            {(me.first_name || me.username)[0]}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{me.first_name || me.username}</p>
            <p className="truncate text-xs">{me.email}</p>
          </div>
          <button
            onClick={() => {
              auth.logout();
              router.replace(`${base}/login`);
            }}
            className="rounded-lg p-2 hover:bg-white/10 hover:text-white"
            title={t.admin.nav.logout}
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <ToastProvider>
      <div className="min-h-screen bg-zinc-50">
        <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{sidebar}</aside>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72">{sidebar}</aside>
          </div>
        )}
        <div className="lg:pl-64">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-zinc-200 bg-white/80 px-4 backdrop-blur lg:hidden">
            <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-zinc-100">{open ? <X /> : <Menu className="size-5" />}</button>
            <Logo href={base} />
          </header>
          <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
