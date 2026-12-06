"use client";

import { Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { locationPath } from "@/lib/locations";
import { Logo } from "@/components/ui/Logo";
import { useI18n } from "@/i18n/I18nProvider";

export function Footer() {
  const { lang, t } = useI18n();
  return (
    <footer className="mt-24 bg-ink text-zinc-400">
      <div className="container-page grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo href={`/${lang}`} dark />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">{t.footer.tagline}</p>
          <div className="mt-6 space-y-2 text-sm">
            <p className="flex items-center gap-2"><Phone className="size-4 text-brand-500" /> 1-800-555-0199</p>
            <p className="flex items-center gap-2"><Mail className="size-4 text-brand-500" /> info@firepieces.ca</p>
            <p className="flex items-center gap-2"><MapPin className="size-4 text-brand-500" /> Montréal, QC</p>
          </div>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">{t.footer.shop}</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href={`/${lang}/products`}>{t.nav.shop}</Link></li>
            <li><Link className="hover:text-white" href={`/${lang}#categories`}>{t.nav.categories}</Link></li>
            <li><Link className="hover:text-white" href={`/${lang}#systems`}>{t.nav.systems}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">{t.footer.help}</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href={locationPath(lang)}>{t.locations.navLabel}</Link></li>
            <li>{t.footer.shippingPolicy}</li>
            <li>{t.footer.returns}</li>
            <li>{t.footer.contact}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4 text-xs">
          <p>© {new Date().getFullYear()} FirePieces. {t.footer.rights}</p>
          <p>
            {t.footer.geoData}{" "}
            <a href="https://www.geonames.org" className="underline hover:text-white" rel="noopener">GeoNames</a> (CC BY 4.0)
          </p>
          <p>Kidde · Ansul · Amerex · Perfect Fry</p>
        </div>
      </div>
    </footer>
  );
}
