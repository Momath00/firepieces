"use client";

import clsx from "clsx";
import { Globe } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { locales } from "@/i18n/config";
import { useI18n } from "@/i18n/I18nProvider";

export function LangSwitcher({ dark = false }: { dark?: boolean }) {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const search = useSearchParams().toString();

  const hrefFor = (l: string) => {
    const parts = pathname.split("/");
    parts[1] = l;
    return parts.join("/") + (search ? `?${search}` : "");
  };

  return (
    <div
      aria-label={t.common.language}
      className={clsx(
        "inline-flex items-center gap-0.5 rounded-lg p-0.5 text-xs font-semibold",
        dark ? "bg-white/10" : "bg-zinc-100",
      )}
    >
      <Globe className={clsx("mx-1 size-3.5", dark ? "text-zinc-400" : "text-zinc-500")} />
      {locales.map((l) => (
        <Link
          key={l}
          href={hrefFor(l)}
          onClick={() => (document.cookie = `lang=${l};path=/;max-age=31536000`)}
          className={clsx(
            "rounded-md px-2 py-1 uppercase transition",
            l === lang
              ? dark ? "bg-white text-zinc-900" : "bg-white text-zinc-900 shadow-xs"
              : dark ? "text-zinc-400 hover:text-white" : "text-zinc-500 hover:text-zinc-900",
          )}
        >
          {l}
        </Link>
      ))}
    </div>
  );
}
