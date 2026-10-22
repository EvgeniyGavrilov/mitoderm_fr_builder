import { expect, it } from "vitest";
import { Component } from "./Component";
import source from "./Component.tsx?raw";
import { products } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("RelatedProducts", source);
it("translates cards, preserves product links and supports missing images", async () => {
 const items = [products.find(p => p.use === "professional")!, {...products.find(p => p.use === "home")!,image:undefined}];
 const view = renderWithLanguage(<Component products={items} />);
 await languageCycle(view,lang => {
  checks.role(view.target,lang,"RelatedProducts.title","heading");
  for (const product of items) {
   const card = view.target.querySelector<HTMLElement>('a[href="/product/'+product.id+'"]')!;
   expect(card).toBeInTheDocument();
   expectLocalized(card,lang,[product.subtitle]);
   checks.text(card,lang,[product.use === "professional" ? "use.professional":"use.home"]);
  }
 });
 expect(view.component.getAllByRole("img")).toHaveLength(1);
});
it("renders no empty section or extra gap without related products", () => {
 const view = renderWithLanguage(<Component products={[]} />);
 expect(view.target).toBeEmptyDOMElement();
});
