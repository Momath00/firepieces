import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ProductImage } from "./ProductImage";

it("la marge demandée remplace la marge par défaut (sinon la vignette est vide)", () => {
  render(<ProductImage src="/a.png" alt="Filtre" padding="p-1" />);
  expect(screen.getByAltText("Filtre")).toHaveClass("p-1");
  expect(screen.getByAltText("Filtre")).not.toHaveClass("p-6");
});

it("marge par défaut pour les grandes images", () => {
  render(<ProductImage src="/a.png" alt="Filtre" />);
  expect(screen.getByAltText("Filtre")).toHaveClass("p-6");
});
