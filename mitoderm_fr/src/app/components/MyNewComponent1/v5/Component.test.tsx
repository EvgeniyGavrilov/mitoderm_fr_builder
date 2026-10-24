import { cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Component } from "./Component";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, translationChecks } from "@test/translationChecks";
import { readFileSync } from "node:fs";
import source from "./Component.tsx?raw";

const styles = readFileSync("src/app/components/MyNewComponent1/v5/Component.css", "utf8");

vi.mock("./particleScene", () => ({ mountParticleScene: vi.fn(() => () => {}) }));

afterEach(cleanup);

it("updates all editable text through EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<Component />);
  const checks = translationChecks("MyNewComponent1", source);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["MyNewComponent1.eyebrow", "MyNewComponent1.title", "MyNewComponent1.description"]);
    expect(view.component.getByRole("heading", { level: 2 })).toBeVisible();
  });
  expect(view.target.querySelector(".MyNewComponent1-v5__scene")).toHaveAttribute("aria-hidden", "true");
});

it("keeps text free of a dark overlay and gives bubbles transparent centres", () => {
  const content = styles.match(/\.MyNewComponent1-v5__content\s*\{([^}]+)\}/)?.[1];
  const bubble = styles.match(/\.MyNewComponent1-v5__sphere\s*\{([^}]+)\}/)?.[1];
  expect(content).toContain("background: transparent");
  expect(bubble).toContain("transparent 58%");
  expect(bubble).not.toContain("var(--mito-black)");
  expect(styles).toContain("prefers-reduced-motion: reduce");
});

it("removes the light source and directional reflections while preserving bubbles", () => {
  const view = renderWithLanguage(<Component />);
  expect(view.target.querySelector('[class$="__halo"]')).toBeNull();
  expect(view.target.querySelectorAll(".MyNewComponent1-v5__sphere")).toHaveLength(3);
  const bubble = styles.match(/\.MyNewComponent1-v5__sphere\s*\{([^}]+)\}/)?.[1];
  expect(bubble).toContain("circle at center");
  expect(bubble).not.toContain("box-shadow");
  expect(bubble).not.toContain("ellipse at");
  expect(styles).not.toContain("halo");
  expect(styles).not.toContain("box-shadow");
  expect(styles).not.toContain("MyNewComponent1-v4");
});
