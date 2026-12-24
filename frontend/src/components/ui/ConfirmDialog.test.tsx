import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/config";
import { renderWithI18n } from "@/test/utils";
import { ConfirmProvider, useConfirm } from "./ConfirmDialog";

function Demo({ onDelete }: { onDelete: () => void }) {
  const confirm = useConfirm();
  return <button onClick={async () => { if (await confirm({ title: "Supprimer ?", item: "Buse Ansul" })) onDelete(); }}>Ouvrir</button>;
}

async function open(lang: Locale = "fr") {
  const onDelete = vi.fn();
  renderWithI18n(<ConfirmProvider><Demo onDelete={onDelete} /></ConfirmProvider>, lang);
  await userEvent.click(screen.getByRole("button", { name: "Ouvrir" }));
  return onDelete;
}

describe("ConfirmDialog", () => {
  it("ne supprime rien avant la réponse et affiche l'élément concerné", async () => {
    const onDelete = await open();
    expect(screen.getByRole("alertdialog", { name: "Supprimer ?" })).toHaveTextContent("Buse Ansul");
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("supprime une seule fois après « Oui »", async () => {
    const onDelete = await open();
    await userEvent.click(screen.getByRole("button", { name: "Oui, supprimer" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("« Non » ferme sans supprimer et rend le focus au bouton d'origine", async () => {
    const onDelete = await open();
    await userEvent.click(screen.getByRole("button", { name: "Non, garder" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Ouvrir" })).toHaveFocus();
  });

  it.each(["{Escape}", "{Enter}"])("la touche %s ne supprime pas (focus initial sur « Non »)", async (key) => {
    const onDelete = await open();
    await userEvent.keyboard(key);
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("boutons traduits en anglais", async () => {
    await open("en");
    expect(screen.getByRole("button", { name: "Yes, delete" })).toBeInTheDocument();
  });
});
