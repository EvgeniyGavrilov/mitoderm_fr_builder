import { it } from "vitest";
import { Home } from "./Home";
import source from "./Home.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("Home", source);

it("Home: updates its own translated document description", async () => {
  const view = renderWithLanguage(<Home />);
  await languageCycle(view, (lang) => {
    checks.meta(lang, "hero.desc");
    checks.text(view.target, lang, ["hero.desc"]);
  });
});
