import { expect, it } from "vitest";
import { matchRoutes } from "react-router";
import definitions from "./routes.json";
import { buildRoutes, buildRouteTree } from "./model";

const Empty = () => null;
const identities = import.meta.glob<{ default: { id: string } }>("../pages/*/identity.json", { eager: true });
const pages = Object.fromEntries(["Home", "ProductDetail", "Specialists", "SpecialistDetail", "Journal", "ArticleDetail", "Events", "Legal", ...Object.values(identities).map(module => module.default.id)].map(id => [id, () => null]));
const layouts = { Root: Empty };

it.each([
  ["/", "Home", "home"],
  ["/product/example", "ProductDetail", "product-detail"],
  ["/specialists", "Specialists", "specialists"],
  ["/specialists/example", "SpecialistDetail", "specialist-detail"],
  ["/journal", "Journal", "journal"],
  ["/journal/example", "ArticleDetail", "article-detail"],
  ["/events", "Events", "events"],
  ["/legal", "Legal", "legal"],
  ["/privacy", "Legal", "privacy"],
  ["/terms", "Legal", "terms"],
  ["/cookies", "Legal", "cookies"],
  ["/accessibility", "Legal", "accessibility"],
  ["/not-found/nested", "Home", "fallback"],
  ["/product", "Home", "products-index"],
])("preserves %s → %s", (url, pageId, routeId) => {
  const matches = matchRoutes(buildRoutes(definitions, pages, layouts), url)!;
  expect(matches.at(-1)?.route.id).toBe(routeId);
  expect(matches.at(-1)?.route.Component).toBe(pages[pageId]);
  expect(matches[0].route.Component).toBe(layouts.Root);
});

it("builds nested URLs for the tree from the same definition", () => {
  const tree = buildRouteTree(definitions);
  const specialists = tree[0].children.find(node => node.id === "specialists")!;
  expect(specialists.url).toBe("/specialists");
  expect(specialists.children[0]).toMatchObject({ url: "/specialists/:id", pageId: "SpecialistDetail" });
  expect(tree[0].children.find(node => node.id === "home")?.url).toBe("/");
});

it("keeps the listing as an index route so detail pages do not require its Outlet", () => {
  const routes = buildRoutes(definitions, pages, layouts);
  const listing = routes[0].children!.find(node => node.path === "specialists")!;
  expect(listing.Component).toBeUndefined();
  expect(listing.children![0]).toMatchObject({ index: true, id: "specialists", Component: pages.Specialists });
});

it.each([
  [{ id: "same", label: "A", path: "a", pageId: "Home" }, { id: "same", label: "B", path: "b", pageId: "Home" }],
  [{ id: "missing", label: "Missing", path: "missing", pageId: "Missing" }],
  [{ id: "layout", label: "Missing layout", path: "/", layoutId: "Missing", children: [] }],
  [{ id: "invalid", label: "Index with path", index: true, path: "a", pageId: "Home" }],
  [{ id: "first", label: "First", path: "a/:id", pageId: "Home" }, { id: "second", label: "Second", path: "a/:other", pageId: "Home" }],
])("rejects ambiguous or unregistered route definitions %#", definition => {
  expect(() => buildRoutes(definition, pages, layouts)).toThrow();
});

it("resolves the central definition against the actual public page and layout registries", async () => {
  const registry = await import("./registry");
  const routes = buildRoutes(definitions, registry.pageRegistry, registry.layoutRegistry);
  expect(matchRoutes(routes, "/product/example")!.at(-1)?.route.Component).toBe(registry.pageRegistry.ProductDetail);
  expect(matchRoutes(routes, "/journal/example")!.at(-1)?.route.Component).toBe(registry.pageRegistry.ArticleDetail);
});
