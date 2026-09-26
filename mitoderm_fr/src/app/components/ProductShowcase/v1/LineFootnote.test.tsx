import { it } from "vitest";
import { LineFootnote } from "./ProductShowcase";
import { productLines } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, expectLocalized } from "@test/translationChecks";

it.each(productLines)("LineFootnote/$id: updates all translated props", async (line) => {
  const view = renderWithLanguage(<LineFootnote line={line} />);
  await languageCycle(view, (lang) => {
    expectLocalized(view.target, lang, [line.footnote]);
    
  });
});
