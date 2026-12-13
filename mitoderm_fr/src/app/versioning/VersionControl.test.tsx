// Здесь проверяем механику редактора; реальный вход проверяется в auth/LoginOverlay.test.tsx.
vi.mock("../auth/access", () => ({ requestEditAccess: (allow: () => void) => allow() }));
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Footer, FOOTER_COMPONENT_ID } from "@components/Footer";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { applyVersionConfig, getVersionOverrides } from "./versions";
import configuredVersions from "./component-versions.json";

// jsdom has no layout; use a visible component rectangle for interaction tests.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 100, left: 0, top: 100, right: 800, bottom: 400, width: 800, height: 300, toJSON() {},
  });
});

afterEach(() => vi.unstubAllEnvs());

it("switches Footer through its UI, retains the preview within the page and returns to default", async () => {
  vi.stubEnv("MODE", "versions");
  vi.stubEnv("DEV", true);
  const view = renderWithLanguage(<Footer />);
  expect(view.component.getByRole("contentinfo")).toHaveAttribute("data-version", configuredVersions.Footer);
  expect(screen.queryByRole("combobox")).toBeNull();
  fireEvent.pointerMove(view.component.getByRole("contentinfo"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  expect(screen.getByRole("combobox", { name: "Component version: Footer" })).toHaveValue(configuredVersions.Footer);
  await view.user.selectOptions(screen.getByRole("combobox", { name: "Component version: Footer" }), "v2");
  expect(view.component.getByRole("contentinfo")).toHaveAttribute("data-version", "v2");
  expect(getVersionOverrides()).toEqual({ [FOOTER_COMPONENT_ID]: "v2" });
  expect(localStorage.getItem("mitoderm-component-versions")).toBeNull();
  expect(screen.queryByRole("combobox")).not.toBeNull();
  fireEvent.pointerMove(view.component.getByRole("contentinfo"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  await view.switchLanguage("ru");
  expect(screen.getByRole("combobox", { name: "Версия компонента: Footer" })).toHaveValue("v2");
  await view.switchLanguage("he");
  expect(screen.getByRole("combobox", { name: "גרסת רכיב: Footer" })).toHaveValue("v2");
  view.unmount();
  const restored = renderWithLanguage(<Footer />);
  expect(restored.component.getByRole("contentinfo")).toHaveAttribute("data-version", "v2");
  fireEvent.pointerMove(restored.component.getByRole("contentinfo"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  await restored.user.selectOptions(screen.getByRole("combobox", { name: "Component version: Footer" }), "v3");
  expect(restored.component.getByRole("contentinfo")).toHaveAttribute("data-version", "v3");
  expect(screen.queryByRole("combobox")).not.toBeNull();
  fireEvent.pointerMove(restored.component.getByRole("contentinfo"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  await restored.user.selectOptions(screen.getByRole("combobox", { name: "Component version: Footer" }), "v1");
  expect(restored.component.getByRole("contentinfo")).toHaveAttribute("data-version", "v1");
  expect(screen.queryByRole("combobox")).not.toBeNull();
  fireEvent.pointerMove(restored.component.getByRole("contentinfo"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  await restored.user.selectOptions(screen.getByRole("combobox", { name: "Component version: Footer" }), "");
  expect(screen.getByRole("combobox", { name: "Component version: Footer" })).toHaveValue(configuredVersions.Footer);
  expect(getVersionOverrides()).toEqual({});
  const close = screen.getByRole("button", { name: "Close version selection: Footer" });
  await waitFor(() => expect(close.closest('.version-tools-anchor')).not.toHaveStyle({ pointerEvents: 'none' }));
  await restored.user.click(close);
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(document.querySelector(".version-control-highlight")).toBeNull();
});

it("shows the JSON default and follows hot updates after a temporary selection", async () => {
  vi.stubEnv("MODE", "versions");
  vi.stubEnv("DEV", true);
  applyVersionConfig({ ...configuredVersions, Footer: "v3" });
  const view = renderWithLanguage(<Footer />);
  fireEvent.pointerMove(view.component.getByRole("contentinfo"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  const selector = () => screen.getByRole("combobox", { name: "Component version: Footer" });
  expect(selector()).toHaveValue("v3");
  await view.user.selectOptions(selector(), "v2");
  expect(selector()).toHaveValue("v2");
  expect(view.component.getByRole("contentinfo")).toHaveAttribute("data-version", "v2");
  act(() => applyVersionConfig({ ...configuredVersions, Footer: "v1" }));
  expect(await screen.findByRole("combobox", { name: "Component version: Footer" })).toHaveValue("v1");
  expect(view.component.getByRole("contentinfo")).toHaveAttribute("data-version", "v1");
});


it.each([
  { mode: "development", dev: true },
  { mode: "production", dev: false },
  { mode: "versions", dev: false },
])("hides version controls in $mode with DEV=$dev", ({ mode, dev }) => {
  vi.stubEnv("MODE", mode);
  vi.stubEnv("DEV", dev);
  const view = renderWithLanguage(<Footer />);
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Edit text blocks/ })).not.toBeInTheDocument();
  expect(view.target.querySelector(".editable-text--active")).toBeNull();
});
