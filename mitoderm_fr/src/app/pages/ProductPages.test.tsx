import { expect, it } from "vitest";
import { products } from "@data/products";
import { pageRegistry } from "@app/routing/pageRegistry";
import defaults from "@app/versioning/component-versions.json";
import original from "./ProductDetail/v1/ProductDetail/components-list.json";

const identities = import.meta.glob<{ default: { id: string; productId?: string } }>("./*/identity.json", { eager: true });
const lists = import.meta.glob<{ default: unknown }>("./*/v1/Page/components-list.json", { eager: true });
const sources = import.meta.glob<string>("./*/v1/Page.tsx", { eager: true, query: "?raw", import: "default" });

it("provides exactly one independent registered page for every catalogue product", () => {
  const pages = Object.values(identities).map(module => module.default).filter(identity => identity.productId);
  expect(pages.map(page => page.productId).sort()).toEqual(products.map(product => product.id).sort());
  expect(new Set(pages.map(page => page.id)).size).toBe(products.length);
  for (const page of pages) {
    expect(pageRegistry).toHaveProperty(page.id);
    expect(defaults).toHaveProperty(page.id, "v1");
    const list = lists[`./${page.id}/v1/Page/components-list.json`].default;
    expect(list).toEqual(original);
    expect(list).not.toBe(original);
    const source = sources[`./${page.id}/v1/Page.tsx`];
    expect(source).toContain('./Page/components-list.json');
    expect(source).toContain('identity.productId');
    expect(source).not.toContain('useParams');
    expect(source).toContain('src/app/pages/${identity.id}/v1/Page/components-list.json');
  }
});
