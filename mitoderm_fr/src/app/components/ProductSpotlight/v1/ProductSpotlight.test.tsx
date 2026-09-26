import { it, expect } from "vitest";
import { ProductSpotlight } from "./ProductSpotlight";
import source from "./ProductSpotlight.tsx?raw";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("ProductSpotlight", source);

import { products } from "@data/products";
import { hotspots } from "@data/hotspots";

it("ProductSpotlight: translates the main image and every hotspot accessible name", async () => {
  const view = renderWithLanguage(<ProductSpotlight />);
  await languageCycle(view, (lang) => {
    checks.alt(view.target, lang, "hero.imagealt");
    for (const spot of hotspots) {
      const product = products.find((p) => p.id === spot.productId)!;
      expect(view.component.getByRole("link", { name: product.name + " — " + product.tagline[lang] }))
        .toHaveAttribute("href", "/product/" + product.id);
    }
  });
});

it("ProductSpotlight: translates the open naming chip without losing selection", async () => {
  const product = products.find((p) => p.id === hotspots[0].productId)!;
  const view = renderWithLanguage(<ProductSpotlight />);
  await view.user.click(view.component.getAllByRole("button", { name: product.name })[0]);
  await languageCycle(view, (lang) => {
    checks.text(view.target, lang, ["showcase.learnmore"]);
    expectLocalized(view.target, lang, [product.tagline]);
  });
});
