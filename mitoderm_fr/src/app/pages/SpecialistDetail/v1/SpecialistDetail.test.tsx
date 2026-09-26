import { it, expect } from "vitest";
import { SpecialistDetail } from "./SpecialistDetail";
import source from "./SpecialistDetail.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("SpecialistDetail", source);

import { specialists } from "@data/specialists";
it.each(specialists)("SpecialistDetail/$id: translates all keys and localized profile fields", async (specialist) => {
  const view = renderWithLanguage(<SpecialistDetail />, { route: "/specialists/" + specialist.id, path: "/specialists/:id" });
  await languageCycle(view, (lang) => {
    checks.role(view.target, lang, "spec.back", "link", "/specialists");
    checks.role(view.target, lang, "spec.book", "link", "/#contact");
    checks.text(view.target, lang, ["spec.specialties"]);
    if (specialist.verified) checks.text(view.target, lang, ["spec.certified"]);
    expectLocalized(view.target, lang, [specialist.city, specialist.country, specialist.bio]);
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content", specialist.clinic + " — " + specialist.city[lang] + ", " + specialist.country[lang]);
  });
});
