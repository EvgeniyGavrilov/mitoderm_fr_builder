import { Link, Route, Routes } from "react-router";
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
    checks.role(view.target, lang, "ProductOverview.back", "link", "/#collection");
    checks.role(view.target, lang, "ProductOverview.consult", "link", "/#contact");
    checks.role(view.target, lang, "ProductHighlights.title", "heading");
    checks.text(view.target, lang, [product.use === "professional" ? "use.professional" : "use.home"]);
    const related = products.filter((p) => p.line === product.line && p.id !== product.id);
    if (related.length) checks.role(view.target, lang, "RelatedProducts.title", "heading");
    for (const item of related) {
      const card = view.target.querySelector<HTMLElement>('a[href="/product/' + item.id + '"]')!;
      checks.text(card, lang, [item.use === "professional" ? "use.professional" : "use.home"]);
      expectLocalized(card, lang, [item.subtitle]);
    }
    const line = productLines.find((line) => line.id === product.line)!;
    expectLocalized(view.target, lang, [line.name, product.tagline, product.description, ...product.highlights, ...(product.badge ? [product.badge] : [])]);
    if ((product.images ?? (product.image ? [product.image] : [])).length) {
      expect(view.component.getByAltText(product.name + " — " + product.subtitle[lang])).toBeInTheDocument();
    } else checks.text(view.target, lang, ["ProductOverview.comingSoon"]);
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content", product.subtitle[lang]);
  });
});

it("switches gallery images without changing the product or metadata", async () => {
  const product = products.find(product => (product.images?.length ?? 0) > 1)!;
  const view = renderWithLanguage(<ProductDetail />, { route: "/product/" + product.id, path: "/product/:id" });
  const image = view.component.getByAltText(product.name + " — " + product.subtitle.en);
  expect(image).toHaveAttribute("src", product.images![0]);
  await view.user.click(view.component.getByRole("button", { name: product.name + " — 2" }));
  expect(image).toHaveAttribute("src", product.images![1]);
  expect(view.component.getByRole("heading", { level: 1 })).toHaveTextContent(product.name);
});

it("redirects an unknown product to the catalogue", async () => {
  const view = renderWithLanguage(<Routes><Route path="/product/:id" element={<ProductDetail />} /><Route path="/" element={<p>Catalogue destination</p>} /></Routes>, { route: "/product/missing" });
  expect(await view.component.findByText("Catalogue destination")).toBeInTheDocument();
});

it("updates product data and links when navigating without a full reload", async () => {
 const first = products[0];
 const next = products.find(product => product.id !== first.id)!;
 const view = renderWithLanguage(<><Link to={"/product/" + next.id}>Next product</Link><ProductDetail /></>, {route:"/product/"+first.id,path:"/product/:id"});
 await view.user.click(view.component.getByRole("link",{name:"Next product"}));
 expect(view.component.getByRole("heading",{level:1})).toHaveTextContent(next.name);
 expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content",next.subtitle.en);
 expect(view.target.querySelector('a.group[href="/product/'+next.id+'"]')).not.toBeInTheDocument();
});
