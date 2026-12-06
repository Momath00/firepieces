"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import type { ProvinceDetail } from "@/lib/locations";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Liste A–Z de toutes les villes d'une province, filtrable. Tous les liens sont dans le HTML (indexables). */
export function CitySearch({ cities, basePath }: { cities: ProvinceDetail["cities"]; basePath: string }) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const f = fold(q.trim());
    const map = new Map<string, typeof cities>();
    for (const c of cities) {
      if (f && !fold(c.name).includes(f)) continue;
      const letter = fold(c.name)[0]?.toUpperCase() ?? "#";
      map.set(letter, [...(map.get(letter) ?? []), c]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [cities, q]);

  return (
    <div>
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.locations.searchCity} className="input h-12 pl-10 text-base" aria-label={t.locations.searchCity} />
      </div>
      {groups.length === 0 && <p className="mt-6 text-zinc-500">{t.locations.noCity}</p>}
      <div className="mt-8 space-y-8">
        {groups.map(([letter, list]) => (
          <section key={letter} className="grid gap-4 sm:grid-cols-[3rem_1fr]">
            <h3 className="font-display text-2xl font-bold text-brand-600">{letter}</h3>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3 lg:grid-cols-4">
              {list.map((c) => (
                <li key={c.slug}>
                  <Link href={`${basePath}/${c.slug}`} className="text-zinc-700 hover:text-brand-600 hover:underline">{c.name}</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
