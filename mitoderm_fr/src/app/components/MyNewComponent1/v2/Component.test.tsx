import { cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Component } from "./Component";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, translationChecks } from "@test/translationChecks";
import source from "./Component.tsx?raw";

vi.mock("./particleScene", () => ({ mountParticleScene: vi.fn(() => () => {}) }));

afterEach(cleanup);

it("updates all editable text through EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<Component />);
  const checks = translationChecks("MyNewComponent1", source);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["MyNewComponent1.eyebrow", "MyNewComponent1.title", "MyNewComponent1.description"]);
    expect(view.component.getByRole("heading", { level: 2 })).toBeVisible();
  });
  expect(view.target.querySelector(".MyNewComponent1-v2__scene")).toHaveAttribute("aria-hidden", "true");
});
