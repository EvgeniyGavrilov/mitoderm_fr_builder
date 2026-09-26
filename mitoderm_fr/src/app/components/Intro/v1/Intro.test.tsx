import { it } from "vitest";
import { Intro } from "./Intro";
import source from "./Intro.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("Intro", source);

it("Intro: all dictionary keys update EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<Intro />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["hero.badge","hero.title1","hero.title2","hero.desc","hero.cta1"]);
  });
});
