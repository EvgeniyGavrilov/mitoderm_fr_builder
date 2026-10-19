import { act, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Component, COMPONENT_ID, getVersions, getDictionary } from "./index";
import { setComponentVersion } from "@app/versioning/versions";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle } from "@test/translationChecks";

vi.mock("./v1/scene", () => ({ mountScene: vi.fn(() => () => {}) }));
vi.mock("./v2/scene", () => ({ mountScene: vi.fn(() => () => {}) }));
afterEach(() => { cleanup(); setComponentVersion(COMPONENT_ID, null); });

it("switches v1 → v2 → v1 through the public wrapper, preserving all content and language", async () => {
  expect(getVersions()).toEqual(["v1", "v2"]);
  const view = renderWithLanguage(<Component />);
  await languageCycle(view, (lang) => {
    for (const version of ["v1", "v2", "v1"]) {
      act(() => setComponentVersion(COMPONENT_ID, version));
      expect(view.target.querySelector(`.${version === "v1" ? "exocell-d29" : "exocell-d29-v2"}`)).toBeInTheDocument();
      expect(view.component.getByRole("heading", { level: 2 })).toHaveTextContent(getDictionary()["component_d29a97c698b0d48fe434a0247f825882.title"][lang]);
      expect(view.target.querySelector(".exocell-d29-v2__scene") !== null).toBe(version === "v2");
    }
  });
});
