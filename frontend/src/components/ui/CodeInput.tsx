"use client";

import clsx from "clsx";
import { useRef } from "react";

/** Saisie d'un code en N cases (lettres + chiffres), avec collage et navigation clavier. */
export function CodeInput({
  value, onChange, length = 6, invalid, disabled, label,
}: { value: string; onChange: (v: string) => void; length?: number; invalid?: boolean; disabled?: boolean; label: string }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const chars = Array.from({ length }, (_, i) => value[i] ?? "");
  const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const setAt = (i: number, raw: string) => {
    const c = clean(raw);
    if (!c) return;
    const next = (value.slice(0, i) + c + value.slice(i + c.length)).slice(0, length);
    onChange(next);
    focus(i + c.length);
  };

  return (
    <div role="group" aria-label={label} className="flex justify-center gap-2 sm:gap-3">
      {chars.map((ch, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={ch}
          disabled={disabled}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          spellCheck={false}
          maxLength={length}
          aria-label={`${label} ${i + 1}/${length}`}
          className={clsx(
            "size-12 rounded-xl border-2 bg-white text-center font-mono text-2xl font-bold uppercase transition outline-none sm:size-14",
            invalid ? "border-brand-400 text-brand-700" : ch ? "border-zinc-900" : "border-zinc-200",
            "focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:opacity-50",
          )}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setAt(i, e.target.value.slice(-length))}
          onPaste={(e) => { e.preventDefault(); setAt(0, e.clipboardData.getData("text")); }}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              if (ch) onChange(value.slice(0, i) + value.slice(i + 1));
              else if (i > 0) { onChange(value.slice(0, i - 1) + value.slice(i)); focus(i - 1); }
            } else if (e.key === "ArrowLeft") focus(i - 1);
            else if (e.key === "ArrowRight") focus(i + 1);
          }}
        />
      ))}
    </div>
  );
}
