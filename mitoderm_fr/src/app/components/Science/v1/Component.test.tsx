import { it } from "vitest";
import { Component as Science } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("Science", source);

it("Science: all dictionary keys update EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<Science />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["science.kicker","science.title","science.p1.title","science.p1.body","science.p2.title","science.p2.body","science.p3.title","science.p3.body","science.p4.title","science.p4.body"]);
  });
});
