import { useState } from "react";
import { expect, it } from "vitest";
import { Component } from "./Component";
import source from "./Component.tsx?raw";
import { products, productLines } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("ProductOverview", source);

it.each(products)("translates product $id and preserves links and image alternatives", async product => {
 const line = productLines.find(line => line.id === product.line);
 const view = renderWithLanguage(<Component product={product} line={line} />);
 await languageCycle(view, lang => {
  checks.role(view.target,lang,"ProductOverview.back","link","/#collection");
  checks.role(view.target,lang,"ProductOverview.consult","link","/#contact");
  checks.text(view.target,lang,[product.use === "professional" ? "use.professional" : "use.home"]);
  expectLocalized(view.target,lang,[product.tagline,product.description,...(line ? [line.name]:[]),...(product.badge ? [product.badge]:[])]);
  expect(view.component.getByRole("heading",{level:1})).toHaveTextContent(product.name);
  if ((product.images ?? (product.image ? [product.image]:[])).length) expect(view.component.getByAltText(product.name+" — "+product.subtitle[lang])).toBeInTheDocument();
 });
});

it("handles missing imagery, line and badge in every language", async () => {
 const product = {...products[0],image:undefined,images:[],badge:undefined};
 const view = renderWithLanguage(<Component product={product} />);
 await languageCycle(view,lang => checks.text(view.target,lang,["ProductOverview.comingSoon"]));
 expect(view.component.queryByRole("img")).not.toBeInTheDocument();
});

it("switches gallery views and resets the gallery when the product changes", async () => {
 const product = products.find(product => (product.images?.length ?? 0) > 1)!;
 const next = products.find(item => item.id !== product.id && (item.images?.length ?? 0)>1)!;
 function Host() {
  const [current,setCurrent] = useState(product);
  return <><button onClick={() => setCurrent(next)}>Next product</button><Component product={current} /></>;
 }
 const view = renderWithLanguage(<Host />);
 await view.user.click(view.component.getByRole("button",{name:product.name+" — 2"}));
 expect(view.component.getByAltText(product.name+" — "+product.subtitle.en)).toHaveAttribute("src",product.images![1]);
 await view.user.click(view.component.getByRole("button",{name:"Next product"}));
 expect(view.component.getByAltText(next.name+" — "+next.subtitle.en)).toHaveAttribute("src",next.images![0]);
});
