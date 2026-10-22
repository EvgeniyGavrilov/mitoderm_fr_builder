import { expect, it } from "vitest";
import { Component } from "./Component";
import source from "./Component.tsx?raw";
import { products } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { translationChecks, languageCycle, expectLocalized } from "@test/translationChecks";
const checks = translationChecks("ProductHighlights", source);
it("translates its heading and all data without copying product translations", async () => {
 const view = renderWithLanguage(<Component highlights={products[0].highlights} />);
 await languageCycle(view,lang => {
  checks.role(view.target,lang,"ProductHighlights.title","heading");
  expectLocalized(view.target,lang,products[0].highlights);
  expect(view.component.getAllByRole("listitem")).toHaveLength(products[0].highlights.length);
 });
});
it("accepts empty data and reserves bottom spacing when used alone", () => {
 const view = renderWithLanguage(<Component highlights={[]} />);
 expect(view.component.queryByRole("listitem")).not.toBeInTheDocument();
 expect(view.target.querySelector("section")).toHaveClass("pb-16","lg:pb-24");
});
