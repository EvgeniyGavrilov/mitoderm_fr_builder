import { it } from "vitest";
import { Trust } from "./Trust";
import { trustDataDictionary } from "@data/trust.dict";
import source from "./Trust.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("Trust", source);

it("Trust: all dictionary keys update EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<Trust />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, Object.keys(trustDataDictionary) as (keyof typeof trustDataDictionary)[]);
    checks.text(view.target, lang, ["trust.kicker","trust.title","trust.results.title","trust.results.body","trust.disclaimer","trust.testimonials.title","trust.certs.title"]);
  });
});
