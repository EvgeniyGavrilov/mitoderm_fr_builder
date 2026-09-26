import { it, expect } from "vitest";
import { LineHeader } from "./ProductShowcase";
import { productLines } from "@data/products";
import { getDictionary } from "@i18n/dictionaries";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, expectLocalized } from "@test/translationChecks";

const dictionary = getDictionary();

it.each(productLines)("LineHeader/$id: updates all translated props", async (line) => {
  const view = renderWithLanguage(<LineHeader line={line} />);
  await languageCycle(view, (lang) => {
    expectLocalized(view.target, lang, [line.slogan, line.description]);
    expect(view.target).toHaveTextContent(dictionary["showcase.line"][lang]);
  });
});
