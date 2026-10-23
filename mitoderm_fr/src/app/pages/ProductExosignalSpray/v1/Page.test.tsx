import { expect, it } from "vitest";
import { Page } from "../index";
import identity from "../identity.json";
import { products } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";

// Страница должна выбирать свой товар даже при чужом параметре URL.
it.each(["en", "ru", "he"] as const)("renders its fixed product and metadata in %s", (lang) => {
  const product = products.find(product => product.id === identity.productId)!;
  const view = renderWithLanguage(<Page />, { lang, route: "/product/not-this-product", path: "/product/:id" });
  expect(view.component.getByRole("heading", { level: 1 })).toHaveTextContent(product.name);
  expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content", product.subtitle[lang]);
  expect(view.target).toHaveTextContent(product.description[lang]);
});
