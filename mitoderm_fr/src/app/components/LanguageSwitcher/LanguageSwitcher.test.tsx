import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkEditPermission, clearToken, TOKEN_KEY } from "@app/auth/api";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { LanguageSwitcher, LANGUAGE_SWITCHER_COMPONENT_ID } from "./index";
import { readVersions } from "@app/versioning/versions";

beforeEach(async () => {
  localStorage.setItem(TOKEN_KEY, "jwt-for-test");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ canEdit: true }))));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 100, bottom: 400, left: 0, right: 800, width: 800, height: 300 } as DOMRect);
  await checkEditPermission();
});

afterEach(() => {
  clearToken();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("switches to v2, clears text selection, and retains the selected language", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  const view = renderWithLanguage(<LanguageSwitcher />);
  const trigger = view.component.getByRole("button", { name: "Change language" });
  await view.user.click(trigger);
  await view.user.click(view.component.getByRole("button", { name: "Русский" }));
  fireEvent.pointerMove(trigger, { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  fireEvent.keyUp(window, { key: "Control" });
  await view.user.dblClick(trigger);
  expect(trigger).toHaveClass("editable-text--active");
  await view.user.selectOptions(screen.getByRole("combobox", { name: "Версия компонента: LanguageSwitcher" }), "v2");
  const next = view.component.getByRole("button", { name: "Change language" });
  expect(next).not.toBe(trigger);
  expect(next).toHaveClass("language-switcher-v2-trigger");
  expect(next).not.toHaveClass("editable-text--active");
  expect(next).toHaveTextContent("RU");
  expect(readVersions()[LANGUAGE_SWITCHER_COMPONENT_ID]).toBe("v2");
  const selector = screen.getByRole("combobox", { name: "Версия компонента: LanguageSwitcher" });
  expect(selector).toHaveValue("v2");
  expect(document.querySelector(".version-control-highlight")).not.toBeNull();
  expect(view.target.querySelector('[data-text-selected="true"]')).toBeNull();
  await view.user.click(next);
  expect(next).toHaveAttribute("aria-expanded", "false");
  fireEvent.mouseDown(document.body);
  expect(next).toHaveAttribute("aria-expanded", "false");
});
