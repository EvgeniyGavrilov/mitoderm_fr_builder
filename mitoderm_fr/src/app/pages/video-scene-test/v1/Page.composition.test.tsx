import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { Page } from "./Page";
import identity from "../identity.json";

type Block = { key: string; componentId: string; label: string; props: Record<string, unknown>; hidden?: boolean; background?: boolean };
const fixture = vi.hoisted(() => ({ blocks: [] as Block[], hidden: vi.fn(() => null) }));
vi.mock("./components-list.json", () => ({ default: fixture.blocks }));
vi.mock("@app/components/registry", () => ({ componentRegistry: {
  Hidden: fixture.hidden,
  Text: ({ text }: { text: string }) => <section>{text}</section>,
} }));
vi.mock("@hooks/useDocumentMeta", () => ({ useDocumentMeta: vi.fn() }));
vi.mock("@app/versioning/ComponentBuilder", () => ({
  COMPONENT_BUILDER_RULES: [],
  ComponentBuilder: ({ sourceFile, after, before }: { sourceFile: string; after?: string; before?: string }) => (
    <aside data-testid="insertion" data-source={sourceFile} data-after={after} data-before={before} />
  ),
}));
beforeEach(() => { fixture.blocks.length = 0; });

it("offers the first insertion into an empty list with both boundaries absent", () => {
  render(<Page />);
  const marker = screen.getByTestId("insertion");
  expect(marker).toHaveAttribute("data-source", `src/app/pages/${identity.id}/v1/components-list.json`);
  expect(marker).not.toHaveAttribute("data-after");
  expect(marker).not.toHaveAttribute("data-before");
});

it("renders JSON order and props, skips hidden entries and retains physical neighbours", () => {
  fixture.blocks.push(
    { key: "first", componentId: "Text", label: "First", props: { text: "First section" } },
    { key: "hidden", componentId: "Hidden", label: "Hidden", props: {}, hidden: true },
    { key: "last", componentId: "Text", label: "Last", props: { text: "Last section" } },
  );
  render(<Page />);
  expect(fixture.hidden).not.toHaveBeenCalled();
  expect(screen.getByText("First section").compareDocumentPosition(screen.getByText("Last section")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const markers = screen.getAllByTestId("insertion");
  expect(markers).toHaveLength(3);
  expect(markers[0]).toHaveAttribute("data-before", "first");
  expect(markers[1]).toHaveAttribute("data-after", "first");
  expect(markers[1]).toHaveAttribute("data-before", "hidden");
  expect(markers[2]).toHaveAttribute("data-after", "last");
  expect(markers[2]).not.toHaveAttribute("data-before");
});

it("retains the insertion point while a new module is pending during HMR", () => {
  fixture.blocks.push({ key: "pending", componentId: "PendingModule", label: "Pending", props: {} });
  render(<Page />);
  expect(screen.getAllByTestId("insertion")).toHaveLength(2);
});
