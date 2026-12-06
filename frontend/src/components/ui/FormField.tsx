"use client";

import clsx from "clsx";
import { Eye, EyeOff, Lock, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";

type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

/** Champ texte avec libellé et icône à gauche (personne, courriel, téléphone…). */
export function TextField({
  label, name, icon: Icon, className, hint, ...props
}: { label: string; name: string; icon?: LucideIcon; hint?: React.ReactNode } & InputProps) {
  return (
    <div className={className}>
      <label className="label" htmlFor={props.id ?? name}>{label}</label>
      <div className="relative">
        {Icon && <Icon aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />}
        <input id={props.id ?? name} name={name} className={clsx("input", Icon && "pl-10")} {...props} />
      </div>
      {hint && <div className="mt-1.5 text-xs">{hint}</div>}
    </div>
  );
}

/** Mot de passe : icône cadenas + bouton œil pour afficher / masquer. */
export function PasswordField({
  label, name, className, hint, invalid, ...props
}: { label: string; name: string; hint?: React.ReactNode; invalid?: boolean } & Omit<InputProps, "type">) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const id = props.id ?? name;
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <Lock aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          className={clsx("input pr-11 pl-10", invalid && "border-brand-400 focus:border-brand-500 focus:ring-brand-500/20")}
          aria-invalid={invalid || undefined}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
          aria-label={visible ? t.account.hidePassword : t.account.showPassword}
          aria-pressed={visible}
          title={visible ? t.account.hidePassword : t.account.showPassword}
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {hint && <div className="mt-1.5 text-xs">{hint}</div>}
    </div>
  );
}

/** Indicateur de correspondance entre mot de passe et confirmation. */
export function PasswordMatch({ password, confirm }: { password: string; confirm: string }) {
  const { t } = useI18n();
  if (!confirm) return null;
  const ok = password === confirm;
  return (
    <p role="status" className={ok ? "text-emerald-600" : "text-brand-600"}>
      {ok ? `✓ ${t.account.passwordMatch}` : t.account.passwordMismatch}
    </p>
  );
}
