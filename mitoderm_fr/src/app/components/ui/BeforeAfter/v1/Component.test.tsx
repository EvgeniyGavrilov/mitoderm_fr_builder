import { it, expect } from "vitest";
import { Component as BeforeAfter } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("BeforeAfter", source);

import { getDictionary } from "@i18n/dictionaries";

const dictionary = getDictionary();

it("BeforeAfter: translates labels, image descriptions, slider and both navigation buttons", async () => {
  const view = renderWithLanguage(<BeforeAfter />);
  await languageCycle(view, async (lang) => {
    checks.text(view.target, lang, ["trust.before", "trust.after", "trust.drag"]);
    checks.role(view.target, lang, "trust.drag", "slider");
    checks.role(view.target, lang, "trust.prev", "button");
    checks.role(view.target, lang, "trust.next", "button");
    const cases = view.target.querySelectorAll<HTMLButtonElement>("button[aria-current]");
    expect(cases).toHaveLength(3);
    for (const button of cases) {
      await view.user.click(button);
      const treatment = button.getAttribute("aria-label")!;
      expect(view.target).toHaveTextContent(treatment);
      for (const key of ["trust.before", "trust.after"] as const) {
        expect(view.component.getByAltText(treatment + " — " + dictionary[key][lang])).toBeInTheDocument();
      }
    }
  });
});
