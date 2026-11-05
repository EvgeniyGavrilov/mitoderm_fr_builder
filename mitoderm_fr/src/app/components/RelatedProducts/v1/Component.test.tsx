import { expect, it } from "vitest";
import { useState } from "react";
import { Component as RelatedProducts } from "..";
import { resolvePageTarget, targetSelector } from "@app/scene-animation/anchors/targets";
import { Component } from "./Component";
import source from "./Component.tsx?raw";
import { products } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("RelatedProducts", source);
it("uses id-index for list positions and keeps multiple instances separate", async () => {
 function Lists() {
  const [items, setItems] = useState(products.slice(0, 2));
  return <><button onClick={() => setItems(previous => [...previous].reverse())}>Reverse</button><RelatedProducts id="related-a" products={items} /><RelatedProducts id="related-b" products={items} /></>;
 }
 const view = renderWithLanguage(<Lists />);
 const first = document.getElementById('related-a-0')!;
 expect(first).toHaveAttribute('href', `/product/${products[0].id}`);
 const selector = targetSelector(first)!;
 expect(selector).toBe('[id="related-a-0"]');
 expect(document.querySelectorAll('[id="related-a-0"]')).toHaveLength(1);
 expect(document.getElementById('related-b-0')).not.toBe(first);
 await view.user.click(view.component.getByRole('button', { name: 'Reverse' }));
 expect(resolvePageTarget(selector)).toHaveAttribute('href', `/product/${products[1].id}`);
 expect(first.id).toBe('related-a-1');
 await view.switchLanguage('he');
 expect(resolvePageTarget(selector)).toHaveAttribute('href', `/product/${products[1].id}`);
});
it("preserves the chosen product anchor through reorder, translation and removal", async () => {
 function List() {
  const [items, setItems] = useState(products.slice(0, 3));
  return <><button onClick={() => setItems(previous => [...previous].reverse())}>Reverse</button><button onClick={() => setItems(previous => previous.filter(p => p.id !== products[1].id))}>Remove</button><RelatedProducts products={items} __sceneKey="recommendations" /></>;
 }
 const view = renderWithLanguage(<List />);
 const item = view.target.querySelector(`[data-scene-item="product:${products[1].id}"]`)!;
 const selector = targetSelector(item)!;
 expect(selector).toContain('data-scene-node');
 await view.user.click(view.component.getByRole('button', { name: 'Reverse' }));
 await view.switchLanguage('ru');
 expect(resolvePageTarget(selector)).toBe(item);
 await view.user.click(view.component.getByRole('button', { name: 'Remove' }));
 expect(() => resolvePageTarget(selector)).toThrow(/Не найден/);
});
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
