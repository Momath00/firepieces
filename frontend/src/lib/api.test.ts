import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n";
import { ApiError, errorMessages } from "./api";
import { paymentErrors } from "./payment-errors";

describe("errorMessages", () => {
  it("aplatit les erreurs DRF imbriquées", () => {
    const err = new ApiError(400, { email: ["email_taken"], items: [["Stock insuffisant"]], detail: "x" });
    expect(errorMessages(err)).toEqual(["email_taken", "Stock insuffisant", "x"]);
  });
  it("ignore les erreurs non-API", () => {
    expect(errorMessages(new Error("boom"))).toEqual([]);
  });
});

describe("paymentErrors", () => {
  it("traduit les codes de paiement", () => {
    const fr = getDictionary("fr");
    const en = getDictionary("en");
    const err = new ApiError(503, { detail: "payment_not_configured" });
    expect(paymentErrors(err, fr)).toEqual([fr.checkout.paymentNotConfigured]);
    expect(paymentErrors(err, en)).toEqual([en.checkout.paymentNotConfigured]);
  });
  it("renvoie un message générique si l'erreur est inconnue", () => {
    const fr = getDictionary("fr");
    expect(paymentErrors(new Error("réseau"), fr)).toEqual([fr.common.error]);
  });
});
