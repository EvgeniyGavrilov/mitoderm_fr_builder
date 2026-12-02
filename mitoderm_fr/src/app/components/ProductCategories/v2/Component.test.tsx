import { afterEach, beforeEach, it, expect } from "vitest";
import { act } from "@testing-library/react";
import { ProductCategories } from "../index";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
import { setComponentVersion } from "@app/versioning/versions";
const checks = translationChecks("ProductCategories", source);

import { products } from "@data/products";

beforeEach(() => act(() => setComponentVersion("ProductCategories", "v2")));
afterEach(() => act(() => setComponentVersion("ProductCategories", null)));

it("ProductCategories: translates all collapsed headings and open-button labels", async () => {
  const view = renderWithLanguage(<ProductCategories />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, [
      "cats.kicker", "cats.title", "cats.intro",
      "cats.1.title", "cats.1.sub", "cats.2.title", "cats.2.line2", "cats.2.sub",
      "cats.3.title", "cats.3.line2", "cats.3.sub", "cats.4.title", "cats.4.sub",
    ]);
    checks.role(view.target, lang, "cats.open", "button", undefined, 4);
  });
});

it.each(["biospicules", "face", "hair", "devices"])("ProductCategories/%s: translates the expanded panel without closing it", async (line) => {
  const view = renderWithLanguage(<ProductCategories />);
  const toggle = view.target.querySelector<HTMLButtonElement>('[aria-controls="cat-panel-' + line + '"]')!;
  await view.user.click(toggle);
  await languageCycle(view, (lang) => {
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    checks.role(view.target, lang, "cats.close", "button", undefined, 1);
    const panel = view.target.querySelector<HTMLElement>("#cat-panel-" + line)!;
    checks.role(panel, lang, "cats.explore", "link", "#line-" + line);
    const displayed = products.filter((p) => panel.querySelector('a[href="/product/' + p.id + '"]'));
    expect(displayed.length).toBeGreaterThan(0);
    for (const use of ["professional", "home"] as const) {
      if (displayed.some((p) => p.use === use)) checks.text(panel, lang, [use === "home" ? "use.home" : "use.professional"]);
    }
    for (const product of displayed) {
      const link = panel.querySelector<HTMLElement>('a[href="/product/' + product.id + '"]')!;
      expectLocalized(link, lang, [product.subtitle]);
    }
  });
});

it("shows linked product cards before a category is expanded", async () => {
  const view = renderWithLanguage(<ProductCategories />);
  const card = view.target.querySelector<HTMLElement>('[data-scene-item="category:face"]')!;
  const link = card.querySelector<HTMLElement>('a[href="/product/v-tech-system"]')!;
  expect(link).toBeInTheDocument();
  await languageCycle(view, (lang) => {
    checks.text(link, lang, ["cats.learnmore"]);
    const product = products.find((p) => p.id === "v-tech-system")!;
    expectLocalized(link, lang, [product.subtitle, product.tagline]);
  });
});

it("uses a single mobile product column and keeps the desktop grid", () => {
  const view = renderWithLanguage(<ProductCategories />);
  const card = view.target.querySelector<HTMLElement>('[data-scene-item="category:face"]')!;
  const list = card.querySelector("ul")!;
  expect(list).toHaveClass("grid-cols-1", "sm:grid-cols-2");
  expect(list.querySelectorAll(":scope > li")).toHaveLength(4);
  const hair = view.target.querySelector<HTMLElement>('[data-scene-item="category:hair"]')!;
  expect(hair.querySelector("ul img")?.parentElement).toHaveClass("h-[170px]");
  expect(list.querySelector("img")?.parentElement).toHaveClass("h-[120px]");
});
