import { describe, expect, it } from "vitest";
import { alternatesFor, inProvince, locationPath, type ProvinceInfo } from "./locations";
import { sitemapIndex, urlset } from "./sitemap";

const prov = (code: string, name_fr: string, name_en = name_fr): ProvinceInfo => ({
  code, name_fr, name_en, slug_fr: "", slug_en: "", delivery_min: 1, delivery_max: 2,
});

describe("locationPath", () => {
  it("utilise un segment traduit", () => {
    expect(locationPath("fr")).toBe("/fr/livraison");
    expect(locationPath("en", "british-columbia", "vancouver")).toBe("/en/delivery/british-columbia/vancouver");
    expect(locationPath("fr", "quebec", "montreal", "le-plateau-mont-royal")).toBe("/fr/livraison/quebec/montreal/le-plateau-mont-royal");
  });
});

describe("inProvince (préposition française correcte)", () => {
  it.each([
    ["QC", "Québec", "au Québec"],
    ["ON", "Ontario", "en Ontario"],
    ["PE", "Île-du-Prince-Édouard", "à l'Île-du-Prince-Édouard"],
    ["NL", "Terre-Neuve-et-Labrador", "à Terre-Neuve-et-Labrador"],
    ["NT", "Territoires du Nord-Ouest", "dans les Territoires du Nord-Ouest"],
  ])("%s → %s", (code, name, expected) => {
    expect(inProvince(prov(code, name), "fr")).toBe(expected);
  });
  it("anglais", () => {
    expect(inProvince(prov("BC", "Colombie-Britannique", "British Columbia"), "en")).toBe("in British Columbia");
  });
});

it("alternatesFor donne la canonique et les hreflang", () => {
  const a = alternatesFor({ fr: "/fr/livraison", en: "/en/delivery" }, "en");
  expect(a.canonical).toBe("/en/delivery");
  expect(a.languages).toEqual({ "fr-CA": "/fr/livraison", "en-CA": "/en/delivery", "x-default": "/fr/livraison" });
});

describe("sitemap", () => {
  it("écrit chaque page dans les deux langues avec hreflang", () => {
    const xml = urlset([{ fr: "/fr/livraison/quebec/montreal", en: "/en/delivery/quebec/montreal", priority: 0.6 }]);
    expect(xml.match(/<url>/g)).toHaveLength(2);
    expect(xml).toContain('hreflang="en-CA" href="http://localhost:3000/en/delivery/quebec/montreal"');
    expect(xml).toContain("<priority>0.6</priority>");
  });
  it("échappe les caractères spéciaux", () => {
    expect(urlset([{ fr: "/fr/a&b", en: "/en/a&b" }])).toContain("/fr/a&amp;b");
  });
  it("index des fichiers", () => {
    expect(sitemapIndex(["pages.xml", "cities-0.xml"])).toContain("<loc>http://localhost:3000/sitemaps/cities-0.xml</loc>");
  });
});
