import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAccount } from "@/store/account";
import { jsonResponse, renderWithI18n } from "./utils";

const router = { replace: vi.fn(), push: vi.fn() };
let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => search,
  usePathname: () => "/fr/account/verify",
  useParams: () => ({}),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a>,
}));

import RegisterPage from "@/app/[lang]/(shop)/account/register/page";
import VerifyPage from "@/app/[lang]/(shop)/account/verify/page";

const USER = {
  id: 1, email: "lea@exemple.ca", username: "lea@exemple.ca", is_staff: false, first_name: "Léa", last_name: "Roy",
  company: "", phone: "", address: "", city: "", province: "QC", postal_code: "", country: "Canada", language: "fr" as const,
  email_verified: false,
};

beforeEach(() => {
  router.replace.mockReset();
  search = new URLSearchParams("next=/fr/checkout");
  useAccount.setState({ user: null, status: "idle" });
});

async function fillRegister(password: string, confirm: string) {
  await userEvent.type(screen.getByLabelText("Prénom"), "Léa");
  await userEvent.type(screen.getByLabelText("Nom"), "Roy");
  await userEvent.type(screen.getByLabelText("Courriel"), "lea@exemple.ca");
  await userEvent.type(screen.getByLabelText("Mot de passe"), password);
  await userEvent.type(screen.getByLabelText("Confirmer le mot de passe"), confirm);
}

describe("Inscription", () => {
  it("bloque l'envoi si la confirmation ne correspond pas", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    renderWithI18n(<RegisterPage />);
    await fillRegister("Feu-2026-ok", "Feu-2026-ko");
    expect(screen.getByRole("status")).toHaveTextContent("Les mots de passe ne correspondent pas.");
    await userEvent.click(screen.getByRole("button", { name: /Créer mon compte/ }));
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getAllByText("Les mots de passe ne correspondent pas.").length).toBeGreaterThan(0);
  });

  it("crée le compte puis redirige vers la vérification du courriel", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({ access: "a", refresh: "r", user: USER }, 201));
    renderWithI18n(<RegisterPage />);
    await fillRegister("Feu-2026-ok", "Feu-2026-ok");
    await userEvent.click(screen.getByRole("button", { name: /Créer mon compte/ }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/fr/account/verify?next=%2Ffr%2Fcheckout"));
    const body = JSON.parse(fetch.mock.calls[0][1]!.body as string);
    expect(body).toMatchObject({ password: "Feu-2026-ok", password_confirm: "Feu-2026-ok", language: "fr" });
    expect(localStorage.getItem("customer_access")).toBe("a");
  });

  it("affiche l'erreur « courriel déjà utilisé » traduite", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({ email: ["email_taken"] }, 400));
    renderWithI18n(<RegisterPage />);
    await fillRegister("Feu-2026-ok", "Feu-2026-ok");
    await userEvent.click(screen.getByRole("button", { name: /Créer mon compte/ }));
    expect(await screen.findByText(/Un compte existe déjà/)).toBeInTheDocument();
  });
});

describe("Vérification du courriel", () => {
  beforeEach(() => {
    localStorage.setItem("customer_access", "tok");
    useAccount.setState({ user: USER, status: "authenticated" });
  });

  it("envoie le code dès que les 6 caractères sont saisis puis redirige", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({ ...USER, email_verified: true }));
    renderWithI18n(<VerifyPage />);
    expect(screen.getByText(/lea@exemple.ca/)).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("textbox")[0]);
    await userEvent.keyboard("uf4v6a");
    await screen.findByText("Courriel vérifié !");
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ code: "UF4V6A" });
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(router.replace).toHaveBeenCalledWith("/fr/checkout");
    vi.useRealTimers();
  });

  it("affiche l'erreur et le nombre d'essais restants", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({ code: ["code_invalid"], attempts_left: 3 }, 400));
    renderWithI18n(<VerifyPage />);
    await userEvent.click(screen.getAllByRole("textbox")[0]);
    await userEvent.keyboard("AAAA22");
    expect(await screen.findByText("Code incorrect. 3 essais restants.")).toBeInTheDocument();
    expect(screen.getAllByRole("textbox")[0]).toHaveValue("");
  });

  it("le bouton « renvoyer » est désactivé pendant le délai", () => {
    renderWithI18n(<VerifyPage />);
    expect(screen.getByRole("button", { name: /Renvoyer le code dans/ })).toBeDisabled();
  });
});
