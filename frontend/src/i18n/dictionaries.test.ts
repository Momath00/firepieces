import { describe, expect, it } from "vitest";
import en from "./dictionaries/en";
import fr from "./dictionaries/fr";

function shape(obj: unknown, path = ""): string[] {
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    return Object.entries(obj).flatMap(([k, v]) => shape(v, path ? `${path}.${k}` : k));
  }
  return [`${path}:${Array.isArray(obj) ? `array(${obj.length})` : typeof obj}`];
}

describe("dictionnaires FR / EN", () => {
  it("ont exactement les mêmes clés et types", () => {
    expect(shape(en)).toEqual(shape(fr));
  });
  it("n'ont aucune chaîne vide", () => {
    const empty = shape(fr).concat(shape(en)).length && [fr, en].flatMap((d) =>
      JSON.stringify(d).match(/:""/g) ?? [],
    );
    expect(empty).toEqual([]);
  });
  it("les fonctions produisent un texte différent selon la langue", () => {
    expect(fr.checkout.pay("10 $")).not.toBe(en.checkout.pay("$10"));
    expect(fr.account.attemptsLeft(1)).toBe("1 essai restant.");
    expect(en.account.attemptsLeft(3)).toBe("3 attempts left.");
  });
  it("traduisent tous les codes d'erreur de vérification", () => {
    expect(Object.keys(en.account.codeErrors).sort()).toEqual(Object.keys(fr.account.codeErrors).sort());
  });
});
