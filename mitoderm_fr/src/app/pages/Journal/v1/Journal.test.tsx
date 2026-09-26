import { it, expect } from "vitest";
import { Journal } from "./Journal";
import source from "./Journal.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("Journal", source);

import { articles } from "@data/articles";
import { getDictionary } from "@i18n/dictionaries";

const dictionary = getDictionary();
it("Journal: translates every key, filter and article card", async () => {
  const view = renderWithLanguage(<Journal />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["journal.kicker", "journal.title", "journal.intro", "journal.featured", "journal.readtime"]);
    for (const key of ["journal.cat.all", "journal.cat.science", "journal.cat.protocols", "journal.cat.business", "journal.cat.longevity"] as const)
      checks.role(view.target, lang, key, "button");
    checks.meta(lang, "journal.intro");
    expect(document.title).toBe(dictionary["journal.title"][lang] + " · Mitoderm");
    for (const article of articles) {
      const card = view.target.querySelector<HTMLElement>('a[href="/journal/' + article.id + '"]')!;
      expectLocalized(card, lang, [article.title, article.excerpt, ...(article.kicker ? [article.kicker] : [])]);
      expect(card.querySelector("img")).toHaveAttribute("alt", article.title[lang]);
    }
  });
});
