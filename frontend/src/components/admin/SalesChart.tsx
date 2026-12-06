"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate, formatPrice } from "@/lib/format";

type Point = { date: string; revenue: string | number; orders: number };

/** Graphique en aires (SVG pur, sans dépendance) avec info-bulle au survol. */
export function SalesChart({ data }: { data: Point[] }) {
  const { lang } = useI18n();
  const [hover, setHover] = useState<number | null>(null);
  const W = 800, H = 260, P = { t: 16, r: 8, b: 28, l: 56 };

  const { path, area, max, xs, ys } = useMemo(() => {
    const values = data.map((d) => Number(d.revenue));
    const max = Math.max(100, ...values) * 1.15;
    const xs = data.map((_, i) => P.l + (i * (W - P.l - P.r)) / Math.max(1, data.length - 1));
    const ys = values.map((v) => P.t + (H - P.t - P.b) * (1 - v / max));
    const path = xs.map((x, i) => `${i ? "L" : "M"}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(" ");
    const area = `${path} L${xs.at(-1)},${H - P.b} L${xs[0]},${H - P.b} Z`;
    return { path, area, max, xs, ys };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (!data.length) return null;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const labelEvery = Math.ceil(data.length / 6);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--color-brand-500)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--color-brand-500)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((f) => {
          const y = P.t + (H - P.t - P.b) * (1 - f);
          return (
            <g key={f}>
              <line x1={P.l} x2={W - P.r} y1={y} y2={y} stroke="#e4e4e7" strokeDasharray={f ? "3 4" : undefined} />
              <text x={P.l - 8} y={y + 4} textAnchor="end" className="fill-zinc-400 text-[11px]">
                {Math.round((max * f) / 100) * 100 >= 1000 ? `${Math.round((max * f) / 1000)}k` : Math.round(max * f)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) =>
          i % labelEvery === 0 ? (
            <text key={d.date} x={xs[i]} y={H - 8} textAnchor="middle" className="fill-zinc-400 text-[11px]">
              {new Date(d.date + "T12:00").toLocaleDateString(lang === "fr" ? "fr-CA" : "en-CA", { day: "numeric", month: "short" })}
            </text>
          ) : null,
        )}
        <path d={area} fill="url(#fill)" />
        <path d={path} fill="none" stroke="var(--color-brand-600)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null && (
          <>
            <line x1={xs[hover]} x2={xs[hover]} y1={P.t} y2={H - P.b} stroke="#18181b" strokeOpacity="0.15" />
            <circle cx={xs[hover]} cy={ys[hover]} r="5" fill="white" stroke="var(--color-brand-600)" strokeWidth="2.5" />
          </>
        )}
        {xs.map((x, i) => (
          <rect key={i} x={x - (W / data.length) / 2} y={0} width={W / data.length} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl bg-zinc-900 px-3 py-2 text-xs text-white shadow-lg"
          style={{ left: `${(xs[hover] / W) * 100}%`, top: `${(ys[hover] / H) * 100}%`, marginTop: -12 }}
        >
          <p className="text-zinc-400">{formatDate(data[hover].date + "T12:00", lang)}</p>
          <p className="mt-0.5 font-semibold">{formatPrice(data[hover].revenue, lang)}</p>
          <p className="text-zinc-400">{data[hover].orders} cmd</p>
        </div>
      )}
    </div>
  );
}
