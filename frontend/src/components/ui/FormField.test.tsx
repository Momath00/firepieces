import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserRound } from "lucide-react";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { renderWithI18n } from "@/test/utils";
import { PasswordField, PasswordMatch, TextField } from "./FormField";

describe("PasswordField", () => {
  it("affiche puis masque le mot de passe avec le bouton œil", async () => {
    renderWithI18n(<PasswordField name="password" label="Mot de passe" />);
    const input = screen.getByLabelText("Mot de passe");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(input).toHaveAttribute("type", "text");
    await userEvent.click(screen.getByRole("button", { name: "Masquer le mot de passe" }));
    expect(input).toHaveAttribute("type", "password");
  });

  it("le bouton œil ne soumet pas le formulaire", async () => {
    let submitted = false;
    renderWithI18n(<form onSubmit={(e) => { e.preventDefault(); submitted = true; }}><PasswordField name="p" label="P" /></form>);
    await userEvent.click(screen.getByRole("button"));
    expect(submitted).toBe(false);
  });

  it("libellés traduits en anglais", () => {
    renderWithI18n(<PasswordField name="p" label="Password" />, "en");
    expect(screen.getByRole("button", { name: "Show password" })).toBeInTheDocument();
  });
});

describe("PasswordMatch", () => {
  it("n'affiche rien tant que la confirmation est vide", () => {
    const { container } = renderWithI18n(<PasswordMatch password="abc" confirm="" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("signale une différence puis une correspondance", () => {
    const { rerender } = renderWithI18n(<PasswordMatch password="Feu-2026" confirm="Feu" />);
    expect(screen.getByRole("status")).toHaveTextContent("ne correspondent pas");
    rerender(<I18nProvider lang="fr"><PasswordMatch password="Feu-2026" confirm="Feu-2026" /></I18nProvider>);
    expect(screen.getByRole("status")).toHaveTextContent("correspondent");
    expect(screen.getByRole("status")).not.toHaveTextContent("ne correspondent pas");
  });
});

it("TextField associe le libellé et affiche l'icône personne", () => {
  const { container } = renderWithI18n(<TextField name="first_name" label="Prénom" icon={UserRound} />);
  expect(screen.getByLabelText("Prénom")).toHaveClass("pl-10");
  expect(container.querySelector("svg")).not.toBeNull();
});
