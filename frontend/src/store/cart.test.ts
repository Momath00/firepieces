import { beforeEach, describe, expect, it } from "vitest";
import { cartCount, cartSubtotal, useCart } from "./cart";

const item = { id: 1, slug: "filtre", name: "Filtre", sku: "F-1", price: "49.99", image: null, stock: 5 };

describe("panier", () => {
  beforeEach(() => useCart.getState().clear());

  it("ajoute et fusionne les quantités", () => {
    useCart.getState().add(item, 2);
    useCart.getState().add(item, 1);
    expect(useCart.getState().items).toHaveLength(1);
    expect(cartCount(useCart.getState().items)).toBe(3);
  });

  it("ne dépasse jamais le stock", () => {
    useCart.getState().add(item, 99);
    expect(useCart.getState().items[0].quantity).toBe(5);
    useCart.getState().setQuantity(1, 0);
    expect(useCart.getState().items[0].quantity).toBe(1);
  });

  it("calcule le sous-total et retire un article", () => {
    useCart.getState().add(item, 2);
    useCart.getState().add({ ...item, id: 2, price: "10.00" }, 1);
    expect(cartSubtotal(useCart.getState().items)).toBeCloseTo(109.98);
    useCart.getState().remove(1);
    expect(useCart.getState().items.map((i) => i.id)).toEqual([2]);
  });

  it("est persisté dans localStorage", () => {
    useCart.getState().add(item, 1);
    expect(JSON.parse(localStorage.getItem("cart")!).state.items[0].sku).toBe("F-1");
  });
});
