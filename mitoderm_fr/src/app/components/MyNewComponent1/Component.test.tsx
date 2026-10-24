import { act, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Component, COMPONENT_ID, getVersions, getDictionary } from "./index";
import { setComponentVersion } from "@app/versioning/versions";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle } from "@test/translationChecks";

vi.mock("./v2/particleScene", () => ({ mountParticleScene: vi.fn(() => () => {}) }));
vi.mock("./v3/particleScene", () => ({ mountParticleScene: vi.fn(() => () => {}) }));
afterEach(() => { cleanup(); setComponentVersion(COMPONENT_ID, null); });

it("switches v1 → v2 → v1 through the public wrapper, preserving all content and language", async () => {
  expect(getVersions()).toEqual(expect.arrayContaining(["v1", "v2", "v3"]));
  const view = renderWithLanguage(<Component />);
  await languageCycle(view, (lang) => {
    for (const version of ["v1", "v2", "v3", "v1"]) {
      act(() => setComponentVersion(COMPONENT_ID, version));
      expect(view.target.querySelector(`.${version === "v1" ? "MyNewComponent1" : `MyNewComponent1-${version}`}`)).toBeInTheDocument();
      expect(view.component.getByRole("heading", { level: 2 })).toHaveTextContent(getDictionary()["MyNewComponent1.title"][lang]);
      expect(view.target.querySelector(".MyNewComponent1-v2__particles") !== null).toBe(version === "v2");
    }
  });
});
