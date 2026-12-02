import { it } from "vitest";
import { Component as TechExplainer } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("TechExplainer", source);

import type { TechExplainerKey } from "./Component.dict";
import { productLines } from "@data/products";
it.each(productLines)("TechExplainer/$id: translates every dynamically constructed key", async (line) => {
  const view = renderWithLanguage(<TechExplainer line={line.id} />);
  const group = line.id === "peeling" || line.id === "liposomes" ? "face" : line.id;
  const suffixes = ["kicker", "title", "lead", "1.title", "1.body", "2.title", "2.body", "3.title", "3.body"];
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, suffixes.map((suffix) => ("tech." + group + "." + suffix) as TechExplainerKey));
  });
});
