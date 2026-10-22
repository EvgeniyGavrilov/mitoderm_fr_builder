import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ProductDetail } from "./ProductDetail";
import type { Product, LineId } from "@data/products";
import { products } from "@data/products";

const hidden = vi.hoisted(() => vi.fn(() => null));
vi.mock("./ProductDetail/components-list.json", () => ({ default: [
  { key: "hidden", componentId: "Hidden", label: "Hidden", props: {}, hidden: true },
  { key: "overview", componentId: "Overview", label: "Overview", props: { staticValue: "kept" }, dataSource: "product" },
  { key: "hidden-middle", componentId: "Hidden", label: "Hidden", props: {}, hidden: true },
  { key: "line", componentId: "Line", label: "Line", props: {}, dataSource: "line" },
  { key: "highlights", componentId: "Highlights", label: "Highlights", props: {}, dataSource: "highlights" },
  { key: "related", componentId: "Related", label: "Related", props: {}, dataSource: "related" },
  { key: "new", componentId: "NewSection", label: "New section", props: { text: "Newly inserted" } },
  { key: "pending-module", componentId: "Pending", label: "Pending", props: {} },
] }));
vi.mock("react-router", () => ({ useParams: () => ({ id: products[0].id }), Navigate: () => null }));
vi.mock("@i18n/i18n", () => ({ useLang: () => ({ tr: (value: { en: string }) => value.en }) }));
vi.mock("@hooks/useDocumentMeta", () => ({ useDocumentMeta: vi.fn() }));
vi.mock("@app/components/registry", () => ({ componentRegistry: {
  Hidden: hidden,
  Overview: ({ product, staticValue }: {product: Product; staticValue: string}) => <section>{product.name}:{staticValue}</section>,
  Line: ({ line }: {line: LineId}) => <section>Line:{line}</section>,
  Highlights: ({ highlights }: {highlights: Product["highlights"]}) => <section>Highlights:{highlights.length}</section>,
  Related: ({ products }: {products: Product[]}) => <section>Related:{products.map((p: Product) => p.id).join(",")}</section>,
  NewSection: ({ text }: {text: string}) => <section>{text}</section>,
} }));
vi.mock("@app/versioning/ComponentBuilder", () => ({ COMPONENT_BUILDER_RULES: [],
  ComponentBuilder: ({ sourceFile, after, before }: {sourceFile: string; after: string; before?: string}) => <aside data-testid="insertion" data-source={sourceFile} data-after={after} data-before={before} />,
}));

it("renders the JSON order, supplies live data, skips hidden blocks and preserves physical anchors", () => {
  render(<ProductDetail />);
  expect(hidden).not.toHaveBeenCalled();
  expect(screen.getByText(products[0].name + ":kept")).toBeInTheDocument();
  expect(screen.getByText("Line:" + products[0].line)).toBeInTheDocument();
  expect(screen.getByText("Highlights:" + products[0].highlights.length)).toBeInTheDocument();
  const related = products.filter(p => p.line === products[0].line && p.id !== products[0].id);
  expect(screen.getByText("Related:" + related.map(p => p.id).join(","))).toBeInTheDocument();
  expect(screen.getByText("Newly inserted")).toBeInTheDocument();
  const markers = screen.getAllByTestId("insertion");
  expect(markers).toHaveLength(6);
  expect(markers[0]).toHaveAttribute("data-before", "hidden-middle");
  expect(markers[0]).toHaveAttribute("data-after", "overview");
  for (const marker of markers) expect(marker).toHaveAttribute("data-source", "src/app/pages/ProductDetail/v1/ProductDetail/components-list.json");
  expect(screen.getByText("Line:" + products[0].line).compareDocumentPosition(screen.getByText("Newly inserted")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
