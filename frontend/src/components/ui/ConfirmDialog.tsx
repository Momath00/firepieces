"use client";

import { AlertTriangle } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";

export type ConfirmOptions = {
  title: string;
  /** Élément concerné (nom du produit, n° de commande…), mis en évidence. */
  item?: string;
  message?: string;
  /** Libellé du bouton de confirmation (par défaut : « Oui, supprimer »). */
  confirmLabel?: string;
};

type Request = ConfirmOptions & { resolve: (ok: boolean) => void };

const ConfirmContext = createContext<(options: ConfirmOptions) => Promise<boolean>>(async () => false);

/** `if (!(await confirm({ title }))) return;` — ouvre la fenêtre et attend la réponse. */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ ...options, resolve })),
    [],
  );
  const answer = (ok: boolean) => {
    request?.resolve(ok);
    setRequest(null);
  };
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && <ConfirmDialog {...request} onAnswer={answer} />}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({ title, item, message, confirmLabel, onAnswer }: ConfirmOptions & { onAnswer: (ok: boolean) => void }) {
  const { t } = useI18n();
  const id = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  // Focus sur « Annuler » (choix sans risque), puis retour à l'élément d'origine à la fermeture.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    cancelRef.current?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onAnswer(false);
    } else if (e.key === "Tab") {
      e.preventDefault();
      (document.activeElement === cancelRef.current ? confirmRef : cancelRef).current?.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] grid place-items-center bg-zinc-950/50 p-4 backdrop-blur-sm"
      onKeyDown={onKeyDown}
      onClick={(e) => e.target === e.currentTarget && onAnswer(false)}
    >
      <div role="alertdialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><AlertTriangle className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 id={`${id}-title`} className="font-display text-lg font-bold text-zinc-900">{title}</h2>
            <div id={`${id}-body`} className="mt-1.5 space-y-1.5 text-sm text-zinc-600">
              {item && <p className="font-semibold break-words text-zinc-900">{item}</p>}
              {message && <p>{message}</p>}
            </div>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button ref={cancelRef} type="button" className="btn-outline" onClick={() => onAnswer(false)}>{t.confirm.no}</button>
          <button ref={confirmRef} type="button" className="btn-primary" onClick={() => onAnswer(true)}>{confirmLabel ?? t.confirm.yes}</button>
        </div>
      </div>
    </div>
  );
}
