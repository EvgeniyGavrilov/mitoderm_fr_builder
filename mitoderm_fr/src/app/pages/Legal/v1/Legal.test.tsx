import { it, expect } from "vitest";
import { Legal } from "./Legal";
import source from "./Legal.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("Legal", source);

import { legalDocs } from "@data/legal";
import { localizedValues } from "@test/translationKeys";

it.each(legalDocs)("Legal/$slug: translates every section, paragraph, list and link", async (doc) => {
  const view = renderWithLanguage(<Legal />, { route: "/" + doc.slug });
  await languageCycle(view, (lang) => {
    checks.role(view.target, lang, "catalog.consult", "link", "/#contact");
    expectLocalized(view.target, lang, [doc.kicker, doc.title, doc.intro, doc.updated]);
    for (const sibling of legalDocs) {
      expect(view.component.getByRole("link", { name: sibling.kicker[lang] })).toHaveAttribute("href", "/" + sibling.slug);
    }
    for (const section of doc.sections) {
      const container = view.target.querySelector<HTMLElement>("article#" + section.id)!;
      expectLocalized(container, lang, localizedValues(section));
      expect(view.component.getByRole("link", { name: section.title[lang] })).toHaveAttribute("href", "#" + section.id);
      for (const block of section.blocks) if (block.type === "link") {
        expect(container.querySelector('a[href="' + block.href + '"]')).toHaveTextContent(block.label[lang]);
      }
    }
    expect(document.title).toBe(doc.title[lang] + " · Mitoderm");
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content", doc.intro[lang]);
  });
});
