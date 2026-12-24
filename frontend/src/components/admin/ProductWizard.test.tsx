import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/ui/ConfirmDialog";
import { ApiError } from "@/lib/api";
import { renderWithI18n } from "@/test/utils";
import { ProductWizard } from "./ProductWizard";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/admin-api", () => ({ adminFetch: api }));

const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const posts = () => api.mock.calls.filter(([, init]) => init?.method === "POST");

function setup(create: () => Promise<unknown>) {
  api.mockImplementation((path: string, init?: RequestInit) => {
    if (init?.method === "POST" || init?.method === "PUT") return create();
    return Promise.resolve(path === "/admin/categories/" ? [{ id: 7, name: "Filtres", name_en: "Filters" }] : []);
  });
  const onSaved = vi.fn(), onClose = vi.fn();
  renderWithI18n(<ConfirmProvider><ProductWizard onSaved={onSaved} onClose={onClose} /></ConfirmProvider>);
  return { onSaved, onClose };
}

async function fillUntilCreate() {
  await userEvent.type(screen.getByLabelText("Nom"), "Buse");
  await userEvent.type(screen.getByLabelText(/^SKU/), "B-1");
  await click("Suivant");
  await userEvent.type(screen.getByLabelText("Prix ($)"), "12.5");
  await click("Suivant");
  await userEvent.selectOptions(await screen.findByLabelText("Catégorie"), await screen.findByRole("option", { name: "Filtres" }));
  await click("Suivant");
  await click("Créer le produit");
}

describe("ProductWizard", () => {
  beforeEach(() => api.mockReset());

  it("ne passe pas à l'étape suivante sans les champs obligatoires", async () => {
    setup(() => Promise.resolve({ id: 1 }));
    await click("Suivant");
    expect(screen.getByText(/Étape 1 sur 5/)).toBeInTheDocument();
  });

  it("crée le produit une seule fois puis propose les photos", async () => {
    const { onSaved, onClose } = setup(() => Promise.resolve({ id: 42 }));
    await fillUntilCreate();
    expect(await screen.findByText(/Étape 5 sur 5/)).toBeInTheDocument();
    expect(posts()).toHaveLength(1);
    expect(JSON.parse(posts()[0][1].body)).toMatchObject({ name: "Buse", sku: "B-1", price: "12.5", category: 7, compare_at_price: null });
    expect(onSaved).toHaveBeenCalled();
    await click("Terminer");
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("revenir en arrière après la création modifie le produit au lieu d'en créer un second", async () => {
    setup(() => Promise.resolve({ id: 42 }));
    await fillUntilCreate();
    await screen.findByText(/Étape 5 sur 5/);
    await click("Précédent");
    await click("Enregistrer");
    await screen.findByText(/Étape 5 sur 5/);
    expect(posts()).toHaveLength(1);
    expect(api).toHaveBeenCalledWith("/admin/products/42/", expect.objectContaining({ method: "PUT" }));
  });

  it("une erreur du serveur ramène à l'étape du champ, sans perdre la saisie", async () => {
    setup(() => Promise.reject(new ApiError(400, { sku: ["SKU déjà utilisé."] })));
    await fillUntilCreate();
    expect(await screen.findByRole("alert")).toHaveTextContent("SKU déjà utilisé.");
    expect(screen.getByText(/Étape 1 sur 5/)).toBeInTheDocument();
    expect(screen.getByLabelText("Nom")).toHaveValue("Buse");
  });

  it("demande confirmation avant de fermer si des champs sont remplis", async () => {
    const { onClose } = setup(() => Promise.resolve({ id: 1 }));
    await userEvent.type(screen.getByLabelText("Nom"), "Buse");
    await click("Fermer");
    await click("Non, garder");
    expect(onClose).not.toHaveBeenCalled();
    await click("Fermer");
    await click("Oui, abandonner");
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
