import { it, expect } from "vitest";
import { Specialists } from "./Specialists";
import source from "./Specialists.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("Specialists", source);

import { getDictionary } from "@i18n/dictionaries";
import { specialists, professions, countries } from "@data/specialists";

const dictionary = getDictionary();

it("Specialists: translates headings, filters, sorting, counts, badges and CTA", async () => {
  const view = renderWithLanguage(<Specialists />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, [
      "spec.kicker", "spec.title", "spec.intro", "spec.filter.region", "spec.filter.profession",
      "spec.count.many", "spec.sort.label", "spec.certified", "spec.profile", "spec.join.title", "spec.join.body",
    ]);
    checks.placeholder(view.target, lang, "spec.search");
    checks.role(view.target, lang, "spec.filter.all", "button", undefined, 2);
    for (const key of ["spec.sort.featured", "spec.sort.name", "spec.sort.city"] as const) checks.role(view.target, lang, key, "button");
    checks.role(view.target, lang, "spec.join.cta", "link", "/#contact");
    checks.meta(lang, "spec.intro");
    expect(document.title).toBe(dictionary["spec.title"][lang] + " · Mitoderm");
    expectLocalized(view.target, lang, [...countries.map((c) => c.label), ...professions.map((p) => p.label)]);
    for (const specialist of specialists) {
      const card = view.target.querySelector<HTMLElement>('a[href="/specialists/' + specialist.id + '"]')!;
      expectLocalized(card, lang, [specialist.city, specialist.country]);
    }
  });
});

it("Specialists: translates the one-result count and reset button without clearing the query", async () => {
  const view = renderWithLanguage(<Specialists />);
  await view.user.type(view.component.getByRole("textbox"), specialists[0].name);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["spec.count.one"]);
    checks.role(view.target, lang, "spec.reset", "button");
    expect(view.component.getByRole("textbox")).toHaveValue(specialists[0].name);
    expect(view.target.querySelectorAll('a[href^="/specialists/"]')).toHaveLength(1);
  });
});

it("Specialists: translates the empty result state and resets the search", async () => {
  const view = renderWithLanguage(<Specialists />);
  await view.user.type(view.component.getByRole("textbox"), "zz-no-matching-specialist-zz");
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["spec.none"]);
    checks.role(view.target, lang, "spec.reset", "button");
    expect(view.target.querySelectorAll('a[href^="/specialists/"]')).toHaveLength(0);
  });
  await view.user.click(view.component.getByRole("button", { name: dictionary["spec.reset"].en }));
  expect(view.component.getByRole("textbox")).toHaveValue("");
  expect(view.target.querySelectorAll('a[href^="/specialists/"]')).toHaveLength(specialists.length);
});
