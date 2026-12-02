import { it } from "vitest";
import { Component as CookieBanner } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("CookieBanner", source);

it("CookieBanner: translates the dialog name, body, both choices and privacy link", async () => {
  const view = renderWithLanguage(<CookieBanner />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["cookie.title", "cookie.body"]);
    checks.role(view.target, lang, "cookie.title", "dialog");
    checks.role(view.target, lang, "cookie.accept", "button");
    checks.role(view.target, lang, "cookie.decline", "button");
    checks.role(view.target, lang, "cookie.read", "link", "/privacy");
  });
});
