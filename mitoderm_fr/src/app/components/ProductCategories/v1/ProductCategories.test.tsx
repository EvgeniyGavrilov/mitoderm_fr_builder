import { it, expect } from "vitest";
import { ProductCategories } from "./ProductCategories";
import source from "./ProductCategories.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("ProductCategories", source);

import { products } from "@data/products";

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
