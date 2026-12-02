import { it, expect } from "vitest";
import { Component as ProductShowcase } from "./Component";
import source from "./Component.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("ProductShowcase", source);

import { products, productLines } from "@data/products";

it("ProductShowcase: translates every dictionary key and every displayed product/line field", async () => {
  // A product without an image exercises the supported coming-soon branch.
  const items = [...products, { ...products[0], id: "test-without-image", image: "" }];
  const view = renderWithLanguage(<ProductShowcase products={items} />);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, [
      "showcase.kicker", "showcase.title", "showcase.line", "showcase.learnmore",
      "showcase.swipe", "catalog.comingsoon", "catalog.cs.dev", "catalog.cs.body",
    ]);
    checks.role(view.target, lang, "catalog.all", "button");
    checks.role(view.target, lang, "catalog.notify", "link", "/#contact");
    for (const line of productLines) {
      expect(view.component.getByRole("button", { name: line.name[lang] })).toBeInTheDocument();
      const section = view.target.querySelector<HTMLElement>("#line-" + line.id)!;
      expectLocalized(section, lang, [line.slogan, line.description, line.footnote]);
      if (items.filter((p) => p.line === line.id).length === 2) expectLocalized(section, lang, line.journey ?? []);
    }
    for (const product of products) {
      const links = view.target.querySelectorAll<HTMLElement>('a[href="/product/' + product.id + '"]');
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        expectLocalized(link, lang, [product.tagline, ...product.highlights.slice(0, 2)]);
        expect(link.querySelector("img")).toHaveAttribute("alt", product.name + " — " + product.subtitle[lang]);
      }
    }
  });
});

it("ProductShowcase: preserves the chosen line while its filter label changes", async () => {
  const line = productLines.find((line) => line.id === "hair")!;
  const view = renderWithLanguage(<ProductShowcase products={products} />);
  await view.user.click(view.component.getByRole("button", { name: line.name.en }));
  await languageCycle(view, (lang) => {
    expect(view.target.querySelectorAll('section[id^="line-"]')).toHaveLength(1);
    expectLocalized(view.target, lang, [line.name, line.slogan, line.description]);
  });
});
