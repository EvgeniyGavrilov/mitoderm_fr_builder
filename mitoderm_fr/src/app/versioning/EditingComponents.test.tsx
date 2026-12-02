import { type ReactNode } from "react";
import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkEditPermission, clearToken, TOKEN_KEY } from "../auth/api";
import { Component as BeforeAfter } from "@components/BeforeAfter/v1/Component";
import { Component as CTA } from "@components/CTA/v1/Component";
import { Component as CookieBanner } from "@components/CookieBanner/v1/Component";
import { Component as FooterV1 } from "@components/Footer/v1/Component";
import { Component as FooterV3 } from "@components/Footer/v3/Component";
import { Component as FooterV2 } from "@components/Footer/v2/Component";
import { Component as HyphenText } from "@components/HyphenText/v1/Component";
import { Component as Intro } from "@components/Intro/v1/Component";
import { Component as LanguageSwitcher } from "@components/LanguageSwitcher/v1/Component";
import { Component as Navbar } from "@components/Navbar/v1/Component";
import { Component as PageHeader } from "@components/PageHeader/v1/Component";
import { Component as Philosophy } from "@components/Philosophy/v1/Component";
import { Component as ProductCategories } from "@components/ProductCategories/v1/Component";
import { LineHeader, LineFootnote, Component as ProductShowcase } from "@components/ProductShowcase/v1/Component";
import { Component as ProductSpotlight } from "@components/ProductSpotlight/v1/Component";
import { Component as Science } from "@components/Science/v1/Component";
import { Component as TechExplainer } from "@components/TechExplainer/v1/Component";
import { Component as Trust } from "@components/Trust/v1/Component";
import { Component as WhyMitoderm } from "@components/WhyMitoderm/v1/Component";
import { hotspots } from "@data/hotspots";
import { products, productLines } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";
beforeEach(async () => {
  localStorage.setItem(TOKEN_KEY, "jwt-for-test");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ canEdit: true }))));
  await checkEditPermission();
});

afterEach(() => {
  clearToken();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const examples: [string, ReactNode][] = [
  ["BeforeAfter", <BeforeAfter />], ["CTA", <CTA />], ["CookieBanner", <CookieBanner />],
  ["Footer v1", <FooterV1 />], ["Footer v2", <FooterV2 />], ["Footer v3", <FooterV3 />],
  ["HyphenText", <HyphenText>Skin-care</HyphenText>], ["HyphenText without hyphens", <HyphenText>Skin</HyphenText>],
  ["Intro", <Intro />], ["LanguageSwitcher", <LanguageSwitcher />], ["Navbar", <Navbar />],
  ["PageHeader", <PageHeader title="Example title" kicker="Example kicker" intro="Example description" />],
  ["Philosophy", <Philosophy />], ["ProductCategories", <ProductCategories />],
  ["LineHeader", <LineHeader line={productLines[0]} />], ["LineFootnote", <LineFootnote line={productLines[0]} />],
  ["ProductShowcase", <ProductShowcase products={products} />], ["ProductSpotlight", <ProductSpotlight />],
  ["Science", <Science />], ["TechExplainer", <TechExplainer line="hair" />], ["Trust", <Trust />], ["WhyMitoderm", <WhyMitoderm />],
];

it.each(examples)("%s highlights an individual text block while retaining its content and styles", (_name, element) => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  const view = renderWithLanguage(<div data-testid="preview">{element}</div>);
  const preview = view.component.getByTestId("preview");
  if (_name === "ProductSpotlight") {
    const product = products.find((product) => product.id === hotspots[0].productId)!;
    fireEvent.click(view.component.getAllByRole("button", { name: product.name })[0]);
  }
  const text = preview.textContent;
  const node = [...preview.querySelectorAll<HTMLElement>('[data-editable-text="true"]')].find((node) => node.textContent?.trim())!;
  expect(node).toBeDefined();
  const style = node.getAttribute("style");
  const parent = node.parentElement;
  expect(preview.querySelector(".editable-text--active")).toBeNull();
  fireEvent.doubleClick(node);
  expect(preview.querySelectorAll(".editable-text--active")).toHaveLength(1);
  expect(node).toHaveClass("editable-text--active");
  expect(node.parentElement).toBe(parent);
  expect(node.getAttribute("style")).toBe(style);
  expect(preview.textContent).toBe(text);
  expect(preview.querySelector("[contenteditable]")).toBeNull();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(preview.querySelector(".editable-text--active")).toBeNull();
});
