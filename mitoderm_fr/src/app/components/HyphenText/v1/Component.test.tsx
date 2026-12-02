import { it, expect } from "vitest";
import { Component as HyphenText } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
translationChecks("HyphenText", source);

import { useLang } from "@i18n/i18n";
const value = { en: "Skin-care", ru: "Уход-за-кожей", he: "טיפוח-עור" };
function LocalizedHyphenText() {
  const { tr } = useLang();
  return <HyphenText>{tr(value)}</HyphenText>;
}
it("HyphenText: updates translated children while preserving hyphens", async () => {
  const view = renderWithLanguage(<LocalizedHyphenText />);
  await languageCycle(view, (lang) => {
    expect(view.target.textContent).toBe(value[lang]);
  });
});
