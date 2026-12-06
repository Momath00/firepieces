"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";

export function SortSelect() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm text-zinc-500">
      {t.catalog.sort}
      <select
        className="input w-auto py-2 pr-8"
        value={params.get("ordering") ?? "-created_at"}
        onChange={(e) => {
          const next = new URLSearchParams(params.toString());
          next.set("ordering", e.target.value);
          next.delete("page");
          router.push(`${pathname}?${next}`, { scroll: false });
        }}
      >
        {Object.entries(t.catalog.sortOptions).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  );
}
