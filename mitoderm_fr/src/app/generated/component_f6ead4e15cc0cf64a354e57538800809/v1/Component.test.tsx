vi.mock("@app/auth/useEditorAuthenticated", () => ({ useEditorAuthenticated: () => true }));
import { expect, it, vi, afterEach } from "vitest";
import { fireEvent } from "@testing-library/react";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { Component, getVersions, getDictionary } from "..";
import { dictionary } from "./Component.dict";

afterEach(() => vi.unstubAllEnvs());

it.each(["en", "ru", "he"] as const)("renders five editable benefit cards through the public registry in %s", (lang) => {
  vi.stubEnv("MODE", "versions");
  vi.stubEnv("DEV", true);
  const view = renderWithLanguage(<Component />, { lang });
  expect(getVersions()).toEqual(["v1"]);
  expect(getDictionary()).toBe(dictionary);
  expect(view.component.getAllByRole("article")).toHaveLength(5);
  expect(view.component.getAllByRole("heading", { level: 3 })).toHaveLength(5);
  expect(view.component.getAllByRole("img")).toHaveLength(5);
  expect(view.component.getByRole("region")).toHaveAccessibleName(dictionary["component_f6ead4e15cc0cf64a354e57538800809.title"][lang]);
  if (lang === "ru") expect(view.component.getAllByText("рыба")).toHaveLength(5);
  for (const image of view.component.getAllByRole("img")) {
    expect(image.getAttribute("src")).toBeTruthy();
    expect(image.getAttribute("alt")).toBeTruthy();
  }
  expect(view.target.querySelectorAll("[data-translation-key]")).toHaveLength(12);
  const heading = view.component.getAllByRole("heading", { level: 3 })[0];
  fireEvent.doubleClick(heading);
  expect(heading).toHaveAttribute("data-text-selected", "true");
  fireEvent.keyDown(heading, { key: "Escape" });
  expect(heading).not.toHaveAttribute("data-text-selected");
});
