import { expect, it } from "vitest";
import { within } from "@testing-library/react";
import { Page } from "./Page";
import blocks from "./components-list.json";
import identity from "../identity.json";
import { products } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { targetSelector, resolvePageTarget } from "@app/scene-animation/anchors/targets";

it("passes explicit JSON IDs to section roots and numbers each list within its section", async () => {
  const view = renderWithLanguage(<Page />);
  const expected = ['overview', 'invitation', 'highlights', 'related', 'technology', 'why'].map(name => `exocell-mask-${name}`);
  const explicitIds = blocks.flatMap(block => typeof (block.props as { id?: unknown }).id === "string" ? [(block.props as { id: string }).id] : []);
  expect(explicitIds).toEqual(expected);
  for (const id of expected) {
    const section = document.getElementById(id)!;
    expect(section).toBeInTheDocument(); expect(section.tagName).toBe('SECTION');
    expect(view.target.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    expect(targetSelector(section)).toBe(`[id="${id}"]`);
  }
  for (const name of ['overview', 'highlights', 'related', 'technology', 'why']) {
    const id = `exocell-mask-${name}`, root = document.getElementById(id)!;
    const items = root.querySelectorAll('[data-scene-item]');
    expect(items.length).toBeGreaterThan(0);
    items.forEach((item, index) => {
      expect(item.id).toBe(`${id}-${index}`);
      expect(targetSelector(item)).toBe(`[id="${id}-${index}"]`);
    });
  }
  await view.switchLanguage('ru');
  expect(resolvePageTarget('[id="exocell-mask-related-0"]')).toBeInTheDocument();
});

// Страница должна выбирать свой товар даже при чужом параметре URL.
it.each(["en", "ru", "he"] as const)("renders its fixed product and metadata in %s", (lang) => {
  const product = products.find(product => product.id === identity.productId)!;
  const view = renderWithLanguage(<Page />, { lang, route: "/product/not-this-product", path: "/product/:id" });
  expect(within(document.getElementById('exocell-mask-overview')!).getByRole("heading", { level: 2 })).toHaveTextContent(product.name.toUpperCase());
  expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content", product.subtitle[lang]);
  expect(view.target).toHaveTextContent(product.description[lang]);
});


it("switches a single panel with clicks and RTL keyboard navigation", async () => {
  const view = renderWithLanguage(<Page />, { lang: "he" });
  const tabs = view.component.getAllByRole("tab");
  expect(tabs).toHaveLength(8);
  expect(tabs[0]).toHaveAccessibleName("הכירו");
  expect(tabs[0]).toHaveAttribute("aria-selected", "true");
  await view.user.click(tabs[1]);
  expect(tabs[1]).toHaveAttribute("aria-selected", "true");
  expect(tabs[0]).toHaveAttribute("tabindex", "-1");
  expect(view.component.getAllByRole("tabpanel")).toHaveLength(1);
  expect(view.component.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tabs[1].id);
  await view.user.keyboard("{ArrowLeft}");
  expect(tabs[2]).toHaveFocus();
  expect(tabs[2]).toHaveAttribute("aria-selected", "true");
  await view.user.keyboard("{End}");
  expect(tabs[7]).toHaveFocus();
  await view.user.keyboard("{Home}{ArrowRight}");
  expect(tabs[7]).toHaveFocus();
});

it("translates tabs and supports LTR keyboard navigation", async () => {
  const view = renderWithLanguage(<Page />);
  await view.user.click(view.component.getByRole("tab", { name: "Meet" }));
  await view.user.keyboard("{ArrowRight}");
  expect(view.component.getByRole("tab", { name: "Why?" })).toHaveFocus();
  await view.switchLanguage("ru");
  expect(view.component.getByRole("tab", { name: "Почему?" })).toHaveAttribute("aria-selected", "true");
  expect(view.component.getAllByRole("tabpanel")).toHaveLength(1);
});


it("supports future tab-specific blocks while keeping shared blocks", async () => {
  const overview: typeof blocks[number] & { tabId?: string } = blocks[0];
  overview.tabId = "meet";
  try {
    const view = renderWithLanguage(<Page />);
    expect(document.getElementById('exocell-mask-overview')).toBeInTheDocument();
    await view.user.click(view.component.getByRole("tab", { name: "Why?" }));
    expect(document.getElementById('exocell-mask-overview')).not.toBeInTheDocument();
    expect(view.component.getByRole("heading", { name: "Highlights" })).toBeInTheDocument();
    await view.user.click(view.component.getByRole("tab", { name: "Meet" }));
    expect(document.getElementById('exocell-mask-overview')).toBeInTheDocument();
  } finally {
    delete overview.tabId;
  }
});

it("exposes the invitation scroll anchor scoped to this product page", () => {
  const view = renderWithLanguage(<Page />);
  const page = view.target.querySelector('[data-scene-page="product/exocell-mask"]');
  expect(page).toBeInTheDocument();
  expect(page!.querySelector('[data-scene-anchor="specialists-invitation"]')).toBeInTheDocument();
});
