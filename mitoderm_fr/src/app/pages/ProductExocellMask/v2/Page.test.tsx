import { expect, it } from "vitest";
import { Page } from "./Page";
import blocks from "./components-list.json";
import identity from "../identity.json";
import { products } from "@data/products";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { targetSelector, resolvePageTarget } from "@app/scene-animation/anchors/targets";

it('renders the page without the legacy tabs menu or an orphaned tab panel', () => {
  const view = renderWithLanguage(<Page />);
  expect(view.target.querySelector('.exocell-tabs-wrap')).toBeNull();
  expect(view.component.queryByRole('tablist')).toBeNull();
  expect(view.component.queryByRole('tabpanel')).toBeNull();
  expect(view.component.getByRole('heading', { name: 'Highlights' })).toBeInTheDocument();
});

it("passes explicit JSON IDs to section roots and numbers each list within its section", async () => {
  const view = renderWithLanguage(<Page />);
  const expected = ['overview', 'invitation', 'highlights', 'related', 'technology', 'why'].map(name => `exocell-mask-${name}`);
  const explicitIds = blocks.flatMap(block => typeof (block.props as { id?: unknown }).id === "string" ? [(block.props as { id: string }).id] : []);
  expect(explicitIds).toEqual(expected);
  const visibleIds = blocks.filter(block => !('hidden' in block && block.hidden)).flatMap(block => typeof (block.props as { id?: unknown }).id === 'string' ? [(block.props as { id: string }).id] : []);
  for (const id of visibleIds) {
    const section = document.getElementById(id)!;
    expect(section).toBeInTheDocument(); expect(section.tagName).toBe('SECTION');
    expect(view.target.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    expect(targetSelector(section)).toBe(`[id="${id}"]`);
  }
  for (const name of ['highlights', 'related', 'technology', 'why']) {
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
  expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute("content", product.subtitle[lang]);
  expect(view.target.querySelector('[data-scene-page="product/exocell-mask"]')).toBeInTheDocument();
});


it("renders previously tab-specific blocks without hiding them", () => {
  const overview: typeof blocks[number] & { tabId?: string; hidden?: boolean } = blocks[0];
  const previousTab = overview.tabId, previousHidden = overview.hidden;
  overview.tabId = "other"; overview.hidden = false;
  try {
    const view = renderWithLanguage(<Page />);
    expect(view.target.querySelector('#exocell-mask-overview')).toBeInTheDocument();
    expect(view.component.getByRole('heading', { name: 'Highlights' })).toBeInTheDocument();
  } finally {
    if (previousTab === undefined) delete overview.tabId; else overview.tabId = previousTab;
    if (previousHidden === undefined) delete overview.hidden; else overview.hidden = previousHidden;
  }
});

it("exposes the invitation scroll anchor scoped to this product page", () => {
  const view = renderWithLanguage(<Page />);
  const page = view.target.querySelector('[data-scene-page="product/exocell-mask"]');
  expect(page).toBeInTheDocument();
  expect(page!.querySelector('[data-scene-anchor="specialists-invitation"]')).toBeNull();
});
