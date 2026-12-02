import { it, expect } from "vitest";
import { Component as Hero } from "./Component";
import source from "./Component.tsx?raw";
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
