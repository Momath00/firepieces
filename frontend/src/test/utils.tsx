import { render } from "@testing-library/react";
import type { Locale } from "@/i18n/config";
import { I18nProvider } from "@/i18n/I18nProvider";

export function renderWithI18n(ui: React.ReactElement, lang: Locale = "fr") {
  return render(<I18nProvider lang={lang}>{ui}</I18nProvider>);
}

export function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}
