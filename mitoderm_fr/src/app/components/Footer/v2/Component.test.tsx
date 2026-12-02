import { it, expect } from "vitest";
import { Component as Footer } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
import { setComponentVersion } from "@app/versioning/versions";

const checks = translationChecks("Footer", source);

import { productLines } from "@data/products";

it("Footer: translates every heading, legal/explore/company link and product line", async () => {
  setComponentVersion("Footer", "v2");
  const view = renderWithLanguage(<Footer />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["footer.tagline", "footer.rights"]);
    for (const key of ["footer.lines", "footer.explore", "footer.company"] as const)
      checks.role(view.target, lang, key, "heading");
    const links = [
      ["footer.privacy", "/privacy"],
      ["footer.terms", "/terms"],
      ["footer.cookies", "/cookies"],
      ["footer.accessibility", "/accessibility"],
      ["nav.specialists", "/specialists"],
      ["nav.journal", "/journal"],
      ["nav.events", "/events"],
      ["footer.science", "/#science"],
      ["footer.philosophy", "/#philosophy"],
      ["nav.partner", "/#contact"],
      ["footer.contact", "/#contact"],
    ] as const;
    for (const [key, href] of links) checks.role(view.target, lang, key, "link", href, 1);
    for (const line of productLines.filter((line) => !line.comingSoon)) {
      expect(view.component.getByRole("link", { name: line.name[lang] }))
        .toHaveAttribute("href", "/#line-" + line.id);
    }
  });
});
