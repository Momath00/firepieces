"use client";

import clsx from "clsx";
import Link from "next/link";
import { useId } from "react";
import { BRAND } from "./brand";

/** Pictogramme : écrou hexagonal (cube) + flamme ajourée d'une goutte d'agent extincteur. */
export function LogoMark({ className, size }: { className?: string; size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="14" y1="6" x2="50" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FF7A45" />
          <stop offset=".55" stopColor="#E42D10" />
          <stop offset="1" stopColor="#A81C0A" />
        </linearGradient>
        <clipPath id={`c${id}`}>
          <path d={BRAND.hex} />
        </clipPath>
      </defs>
      <path d={BRAND.hex} fill={`url(#g${id})`} />
      <g clipPath={`url(#c${id})`}>
        <path d={BRAND.top} fill="#fff" fillOpacity=".16" />
        <path d={BRAND.right} fill="#000" fillOpacity=".14" />
      </g>
      <path d={BRAND.flame} fill="#fff" fillRule="evenodd" />
    </svg>
  );
}

/** Logo complet vectorisé (pictogramme + logotype, point du « i » en goutte). */
export function LogoFull({ dark = false, className }: { dark?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox={`0 0 ${BRAND.width} 64`} className={className} role="img" aria-label="FirePieces">
      <defs>
        <linearGradient id={`d${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FF7A45" />
          <stop offset="1" stopColor="#E42D10" />
        </linearGradient>
      </defs>
      <LogoMark size={64} />
      <path d={BRAND.fire} fill={dark ? "#FFFFFF" : "#0B0F17"} />
      <path d={BRAND.pieces} fill={dark ? "#FF5A36" : "#E42D10"} />
      <path d={BRAND.drop} fill={`url(#d${id})`} />
    </svg>
  );
}

export function Logo({ href, dark = false, suffix }: { href: string; dark?: boolean; suffix?: string }) {
  return (
    <Link href={href} className="group flex items-center gap-2.5" aria-label="FirePieces">
      <LogoFull dark={dark} className="h-9 w-auto transition duration-300 group-hover:scale-[1.03]" />
      {suffix && (
        <span className={clsx("rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase", dark ? "bg-white/10 text-zinc-300" : "bg-zinc-100 text-zinc-500")}>
          {suffix}
        </span>
      )}
    </Link>
  );
}
