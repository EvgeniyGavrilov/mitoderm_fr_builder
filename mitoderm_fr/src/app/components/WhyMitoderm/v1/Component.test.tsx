import { it } from "vitest";
import { Component as WhyMitoderm } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("WhyMitoderm", source);

it("WhyMitoderm: all dictionary keys update EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<WhyMitoderm />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["why.index","why.kicker","why.title","why.1.title","why.1.body","why.2.title","why.2.body","why.3.title","why.3.body"]);
  });
});
