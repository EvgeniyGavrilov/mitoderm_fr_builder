import { cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Component } from "./Component";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, translationChecks } from "@test/translationChecks";
import { readFileSync } from "node:fs";
import source from "./Component.tsx?raw";

const styles = readFileSync("src/app/components/MyNewComponent1/v3/Component.css", "utf8");

vi.mock("./particleScene", () => ({ mountParticleScene: vi.fn(() => () => {}) }));

afterEach(cleanup);

it("updates all editable text through EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<Component />);
  const checks = translationChecks("MyNewComponent1", source);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["MyNewComponent1.eyebrow", "MyNewComponent1.title", "MyNewComponent1.description"]);
    expect(view.component.getByRole("heading", { level: 2 })).toBeVisible();
  });
  expect(view.target.querySelector(".MyNewComponent1-v3__scene")).toHaveAttribute("aria-hidden", "true");
});

it("keeps text free of a dark overlay and gives bubbles transparent centres", () => {
  const content = styles.match(/\.MyNewComponent1-v3__content\s*\{([^}]+)\}/)?.[1];
  const bubble = styles.match(/\.MyNewComponent1-v3__sphere\s*\{([^}]+)\}/)?.[1];
  expect(content).toContain("background: transparent");
  expect(bubble).toContain("transparent 58%");
  expect(bubble).not.toContain("var(--mito-black)");
  expect(styles).toContain("prefers-reduced-motion: reduce");
});
