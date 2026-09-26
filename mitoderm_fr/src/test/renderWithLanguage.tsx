import type { ReactElement } from "react";
import { render, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { LanguageProvider, LANGS, type Lang } from "@i18n/i18n";
import { LanguageSwitcher } from "@components/LanguageSwitcher";

/** Mount once, then switch via the real UI so stale/memoized translations fail. */
export function renderWithLanguage(
  ui: ReactElement,
  { lang = "en", route = "/", path = "*" }: { lang?: Lang; route?: string; path?: string } = {},
) {
  localStorage.setItem("mitoderm-lang", lang);
  const user = userEvent.setup();
  const result = render(
    <MemoryRouter initialEntries={[route]}>
      <LanguageProvider>
        <div data-testid="test-language-controls"><LanguageSwitcher /></div>
        <div data-testid="test-component">
          <Routes><Route path={path} element={ui} /></Routes>
        </div>
      </LanguageProvider>
    </MemoryRouter>,
  );
  const controls = within(result.getByTestId("test-language-controls"));
  const target = result.getByTestId("test-component");

  return {
    ...result,
    user,
    target,
    component: within(target),
    async switchLanguage(lang: Lang) {
      await user.click(controls.getByRole("button", { name: "Change language" }));
      await user.click(controls.getByRole("button", { name: LANGS.find((l) => l.code === lang)!.label }));
    },
  };
}
