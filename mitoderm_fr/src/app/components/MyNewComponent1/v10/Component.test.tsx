import { cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Component } from "./Component";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, translationChecks } from "@test/translationChecks";
import { readFileSync } from "node:fs";

const styles = readFileSync("src/app/components/MyNewComponent1/v10/Component.css", "utf8");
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
  expect(view.target.querySelector(".MyNewComponent1-v10__scene")).toHaveAttribute("aria-hidden", "true");
});

it("uses a black background and keeps text free of shadows and a backdrop", () => {
  const style = document.createElement("style");
  style.textContent = styles;
  document.head.appendChild(style);
  try {
    const view = renderWithLanguage(<Component />);
    const section = view.target.querySelector("section")!;
    expect(getComputedStyle(section).backgroundColor).toBe("rgb(0, 0, 0)");
    expect(section.querySelector('[class$="__halo"]')).toBeNull();
    const content = section.querySelector('[class*="__content"]')!;
    expect(getComputedStyle(content).backgroundImage).toBe("none");
    for (const text of content.querySelectorAll("h2, p")) {
      expect(getComputedStyle(text).textShadow).toBe("none");
    }
  } finally {
    style.remove();
  }
});

it("fills the viewport without a fixed height or a mobile pixel override", () => {
  const style = document.createElement("style");
  style.textContent = styles;
  document.head.appendChild(style);
  try {
    const view = renderWithLanguage(<Component />);
    const section = view.target.querySelector("section")!;
    expect(getComputedStyle(section).minHeight).toBe("100vh");
    expect(getComputedStyle(section).height).not.toBe("100vh");
    expect(styles.match(/min-height\s*:/g)).toHaveLength(1);
  } finally {
    style.remove();
  }
});
