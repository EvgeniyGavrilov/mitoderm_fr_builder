import { cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Component } from "./Component";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, translationChecks } from "@test/translationChecks";
import { readFileSync } from "node:fs";
import source from "./Component.tsx?raw";

const styles = readFileSync("src/app/components/MyNewComponent1/v8/Component.css", "utf8");

vi.mock("./particleScene", () => ({ mountParticleScene: vi.fn(() => () => {}) }));

afterEach(cleanup);

it("updates all editable text through EN → RU → HE → EN", async () => {
  const view = renderWithLanguage(<Component />);
  const checks = translationChecks("MyNewComponent1", source);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["MyNewComponent1.eyebrow", "MyNewComponent1.title", "MyNewComponent1.description"]);
    expect(view.component.getByRole("heading", { level: 2 })).toBeVisible();
  });
  expect(view.target.querySelector(".MyNewComponent1-v8__scene")).toHaveAttribute("aria-hidden", "true");
});

it("keeps text free of a dark overlay and gives bubbles transparent centres", () => {
  const content = styles.match(/\.MyNewComponent1-v8__content\s*\{([^}]+)\}/)?.[1];
  const bubble = styles.match(/\.MyNewComponent1-v8__sphere\s*\{([^}]+)\}/)?.[1];
  expect(content).toContain("background: transparent");
  expect(bubble).toContain("transparent 58%");
  expect(bubble).not.toContain("var(--mito-black)");
  expect(styles).toContain("prefers-reduced-motion: reduce");
});

it("keeps a solid black background without a halo and preserves faint bubble highlights", () => {
  const view = renderWithLanguage(<Component />);
  expect(view.target.querySelectorAll(".MyNewComponent1-v8__halo")).toHaveLength(0);
  expect(view.target.querySelectorAll(".MyNewComponent1-v8__sphere")).toHaveLength(9);
  const bubble = styles.match(/\.MyNewComponent1-v8__sphere\s*\{([^}]+)\}/)?.[1];
  expect(bubble).toContain("circle at center");
  expect(bubble).not.toContain("box-shadow");
  expect(bubble).toContain("var(--mito-gold-soft) 5%, transparent");
  expect(bubble).toContain("ellipse at 30% 24%");
  expect(bubble).not.toContain("var(--mito-cream)");
  expect(styles).not.toContain("halo");
  expect(styles.match(/\.MyNewComponent1-v8\s*\{([^}]+)\}/)?.[1]).toContain("background: var(--mito-black)");
  expect(styles).not.toContain("box-shadow");
  expect(styles).not.toContain("MyNewComponent1-v7");
});

it("keeps all nine bubbles small on desktop and scales them down on mobile", () => {
  const sizes = [...styles.matchAll(/--bubble-size: (\d+)px/g)].map(match => Number(match[1]));
  expect(sizes).toHaveLength(9);
  expect(Math.max(...sizes)).toBeLessThanOrEqual(100);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(24);
  expect(styles).toContain("calc(var(--bubble-size) * .7)");
});
