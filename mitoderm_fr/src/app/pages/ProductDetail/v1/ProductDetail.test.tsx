import { it, expect } from "vitest";
import { ProductDetail } from "./ProductDetail";
import source from "./ProductDetail.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("ProductDetail", source);

import { vi } from "vitest";
import { products, productLines } from "@data/products";

// Supply a product without imagery to cover a supported branch absent from
// today's catalogue. No translation function or component is mocked.
vi.mock("@data/products", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@data/products")>();
  return { ...actual, products: [...actual.products, {
    ...actual.products[0], id: "test-no-image", image: "", images: [],
  }] };
});

it.each(products)("ProductDetail/$id: translates every applicable key and data field", async (product) => {
  const view = renderWithLanguage(<ProductDetail />, { route: "/product/" + product.id, path: "/product/:id" });
  await languageCycle(view, (lang) => {
    checks.role(view.target, lang, "catalog.back", "link", "/#collection");
    checks.role(view.target, lang, "catalog.consult", "link", "/#contact");
    checks.role(view.target, lang, "catalog.highlights", "heading");
    checks.text(view.target, lang, [product.use === "professional" ? "use.professional" : "use.home"]);
    const related = products.filter((p) => p.line === product.line && p.id !== product.id);
    if (related.length) checks.role(view.target, lang, "catalog.related", "heading");
    for (const item of related) {
      const card = view.target.querySelector<HTMLElement>('a[href="/product/' + item.id + '"]')!;
      checks.text(card, lang, [item.use === "professional" ? "use.professional" : "use.home"]);
      expectLocalized(card, lang, [item.subtitle]);
    }
    const line = productLines.find((line) => line.id === product.line)!;
    expectLocalized(view.target, lang, [line.name, product.tagline, product.description, ...product.highlights, ...(product.badge ? [product.badge] : [])]);
    if ((product.images ?? (product.image ? [product.image] : [])).length) {
      expect(view.component.getByAltText(product.name + " — " + product.subtitle[lang])).toBeInTheDocument();
    } else checks.text(view.target, lang, ["catalog.comingsoon"]);
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content", product.subtitle[lang]);
  });
});
