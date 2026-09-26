import { it, expect } from "vitest";
import { LanguageSwitcher } from "./LanguageSwitcher";
import source from "./LanguageSwitcher.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle } from "@test/translationChecks";
translationChecks("LanguageSwitcher", source);

import { LANGS } from "@i18n/i18n";
it("LanguageSwitcher: selects each language, updates its label, closes the menu and saves the choice", async () => {
  const view = renderWithLanguage(<LanguageSwitcher />);
  for (const { code, label, short } of [...LANGS, LANGS[0]]) {
    await view.user.click(view.component.getByRole("button", { name: "Change language" }));
    for (const language of LANGS) expect(view.component.getByRole("button", { name: language.label })).toBeInTheDocument();
    await view.user.click(view.component.getByRole("button", { name: label }));
    expect(view.component.getByRole("button", { name: "Change language" })).toHaveTextContent(short);
    expect(view.component.queryByRole("button", { name: label })).not.toBeInTheDocument();
    expect(localStorage.getItem("mitoderm-lang")).toBe(code);
    expect(document.documentElement).toHaveAttribute("lang", code);
    expect(document.documentElement).toHaveAttribute("dir", code === "he" ? "rtl" : "ltr");
  }
});
