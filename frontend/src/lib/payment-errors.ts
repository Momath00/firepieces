import type { Dictionary } from "@/i18n/dictionaries/fr";
import { errorMessages } from "./api";

/** Traduit les codes d'erreur de paiement renvoyés par l'API. */
export function paymentErrors(err: unknown, t: Dictionary): string[] {
  const c = t.checkout;
  const map: Record<string, string> = {
    payment_not_configured: c.paymentNotConfigured,
    payment_provider_error: c.paymentProviderError,
    already_paid: c.alreadyPaid,
    not_payable: c.notPayable,
    email_not_verified: c.verifyFirstText,
    too_many_failed_payments: c.tooManyFailures,
  };
  const msgs = errorMessages(err).map((m) => map[m] ?? m);
  return msgs.length ? msgs : [t.common.error];
}
