"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { useAccount } from "@/store/account";

/** Redirige vers la connexion si aucun client n'est connecté (avec retour à la page courante). */
export function useRequireAccount() {
  const { lang } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const { user, status, load } = useAccount();
  useEffect(() => {
    if (status === "idle") load();
    if (status === "guest") router.replace(`/${lang}/account/login?next=${encodeURIComponent(pathname)}`);
  }, [status, load, router, lang, pathname]);
  return user;
}
