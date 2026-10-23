import { expect, it } from "vitest";
import { matchRoutes } from "react-router";
import { products } from "@data/products";
import { pageRegistry } from "./pageRegistry";
import definitions from "./routes.json";
import { buildRoutes, buildRouteTree } from "./model";

const identities = import.meta.glob<{ default: { id: string; productId?: string } }>("../pages/*/identity.json", { eager: true });
const pages = Object.values(identities).map(module => module.default);
const routes = buildRoutes(definitions, pageRegistry, { Root: () => null });

it.each(products)("maps the existing /product/$id URL to its dedicated page", product => {
  const identity = pages.find(page => page.productId === product.id)!;
  const match = matchRoutes(routes, `/product/${product.id}`)!.at(-1)!;
  expect(match.route.Component).toBe(pageRegistry[identity.id as keyof typeof pageRegistry]);
  const tree = buildRouteTree(definitions)[0].children.find(node => node.path === "product")!;
  expect(tree.children.find(node => node.path === product.id)).toMatchObject({
    pageId: identity.id, url: `/product/${product.id}`,
  });
});

it("keeps the generic detail fallback for unknown product IDs", () => {
  expect(matchRoutes(routes, "/product/unknown")!.at(-1)?.route.Component).toBe(pageRegistry.ProductDetail);
});
