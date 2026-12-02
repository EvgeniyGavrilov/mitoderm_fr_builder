import { it, expect } from "vitest";
import { Component as CTA } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
const checks = translationChecks("CTA", source);

import { getDictionary } from "@i18n/dictionaries";

const dictionary = getDictionary();

it("CTA: translates all copy, placeholder and submit button without clearing input", async () => {
  const view = renderWithLanguage(<CTA />);
  await view.user.type(view.component.getByRole("textbox"), "test@example.com");
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["cta.kicker", "cta.title", "cta.desc"]);
    checks.placeholder(view.target, lang, "cta.placeholder");
    checks.role(view.target, lang, "cta.button", "button");
    expect(view.component.getByRole("textbox")).toHaveValue("test@example.com");
  });
});

it("CTA: translates the success state and keeps the form submitted", async () => {
  const view = renderWithLanguage(<CTA />);
  await view.user.type(view.component.getByRole("textbox"), "test@example.com");
  await view.user.click(view.component.getByRole("button", { name: dictionary["cta.button"].en }));
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["cta.thanks"]);
    expect(view.component.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
