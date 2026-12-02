import { it } from "vitest";
import { Component as Trust } from "./Component";
import { trustDataDictionary } from "@data/trust.dict";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("Trust", source);

it("Trust: all dictionary keys update EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<Trust />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, Object.keys(trustDataDictionary) as (keyof typeof trustDataDictionary)[]);
    checks.text(view.target, lang, ["trust.instagram.kicker", "trust.instagram.title", "trust.instagram.london", "trust.instagram.telAviv", "trust.instagram.dubai", "trust.instagram.milan", "trust.instagram.paris"]);
    checks.role(view.target, lang, "trust.instagram.previous", "button");
    checks.role(view.target, lang, "trust.instagram.next", "button");
    checks.text(view.target, lang, ["trust.kicker","trust.title","trust.results.title","trust.results.body","trust.disclaimer","trust.testimonials.title","trust.certs.title"]);
  });
});

it("places the Instagram events between the disclaimer and testimonials", () => {
  const view = renderWithLanguage(<Trust />);
  const text = view.target.textContent ?? "";
  expect(text.indexOf("Individual results may vary")).toBeLessThan(text.indexOf("Live from our events"));
  expect(text.indexOf("Live from our events")).toBeLessThan(text.indexOf("What specialists say"));
  expect(view.target.querySelector('a[href="https://www.instagram.com/mitoderm/"]')).toBeTruthy();
  expect(view.target.querySelectorAll('img[src*="assets/"]')).toHaveLength(5);
});
