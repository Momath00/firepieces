import { describe, expect, it } from "vitest";
import { formatNumber, formatPrice } from "./format";

const norm = (s: string) => s.replace(/\s/g, " ");

describe("formatPrice", () => {
  it("formate en dollars canadiens selon la langue", () => {
    expect(norm(formatPrice("1234.5", "fr"))).toBe("1 234,50 $");
    expect(formatPrice(1234.5, "en")).toBe("$1,234.50");
  });
  it("traite null comme 0", () => {
    expect(formatPrice(null, "en")).toBe("$0.00");
  });
});

it("formatNumber utilise les séparateurs locaux", () => {
  expect(norm(formatNumber(12000, "fr"))).toBe("12 000");
  expect(formatNumber(12000, "en")).toBe("12,000");
});
