import { it, expect } from "vitest";
import { Hero } from "./Hero";
import source from "./Hero.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
translationChecks("Hero", source);

import { getDictionary } from "@i18n/dictionaries";

const dictionary = getDictionary();
it("Hero: passes language changes to the product image", async () => {
  const view = renderWithLanguage(<Hero />);
  await languageCycle(view, (lang) => {
    expect(view.component.getByAltText(dictionary["hero.imagealt"][lang])).toBeInTheDocument();
  });
});
