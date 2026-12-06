import { expect, it } from "vitest";
import { safeNext } from "./AuthShell";

it("safeNext n'accepte que les chemins internes (pas de redirection ouverte)", () => {
  expect(safeNext("/fr/checkout", "/fr")).toBe("/fr/checkout");
  expect(safeNext("https://evil.com", "/fr")).toBe("/fr");
  expect(safeNext("//evil.com", "/fr")).toBe("/fr");
  expect(safeNext(null, "/fr/account")).toBe("/fr/account");
});

import { passwordScore } from "./AuthShell";

it("passwordScore évalue la robustesse du mot de passe", () => {
  expect(passwordScore("")).toBe(0);
  expect(passwordScore("12345678901234")).toBe(1); // uniquement des chiffres
  expect(passwordScore("motdepasse")).toBe(1);
  expect(passwordScore("Motdepasse-long")).toBe(3);
  expect(passwordScore("Feu-2026-Extincteur")).toBe(4);
});
