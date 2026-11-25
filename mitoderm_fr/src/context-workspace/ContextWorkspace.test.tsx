import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ContextWorkspace, type ContextNode, type ContextSelection, type ContextWorkspaceTransport, type DocumentSnapshot, type TreeResponse } from "./index";

const paths = {
  root: ".",
  global: "README.md",
  frontend: "mitoderm_fr",
  frontendDocument: "mitoderm_fr/README.md",
  components: "mitoderm_fr/src/app/components",
  pages: "mitoderm_fr/src/app/pages",
  entity: "mitoderm_fr/src/app/components/SceneNavMenu",
  selected: "mitoderm_fr/src/app/components/SceneNavMenu/v1",
  local: "mitoderm_fr/src/app/components/SceneNavMenu/GUIDELINE.md",
  shared: "mitoderm_fr/src/app/components/GUIDELINES.md",
  page: "mitoderm_fr/src/app/pages/video-scene-test/v1",
  pageLocal: "mitoderm_fr/src/app/pages/video-scene-test/GUIDELINE.md",
  related: "mitoderm_fr/src/app/components/TestAnimationComponent/v1",
  relatedLocal: "mitoderm_fr/src/app/components/TestAnimationComponent/GUIDELINE.md",
  unrelated: "mitoderm_fr/src/app/components/UnrelatedComponent/v1",
};

function node(id: string, path: string, kind: string, parentId = "", childIds: string[] = [], documentId?: string): ContextNode {
  return { id, path, kind, title: path.split("/").pop() ?? path, parentId, childIds, ...(documentId ? { documentId } : {}) };
}

const nodes: ContextNode[] = [
  node("root", paths.root, "application", "", ["global", "frontend"]),
  node("global", paths.global, "document", "root", [], "doc-global"),
  node("frontend", paths.frontend, "frontend", "root", ["frontend-document", "components", "pages"]),
  node("frontend-document", paths.frontendDocument, "document", "frontend", [], "doc-frontend"),
  node("components", paths.components, "directory", "frontend", ["shared", "entity", "related", "unrelated"]),
  node("pages", paths.pages, "directory", "frontend", ["page"]),
  node("entity", paths.entity, "component", "components", ["selected", "local"]),
  { ...node("selected", paths.selected, "component-version", "entity"), relations: [
    { type: "local-guideline", targetId: "local" },
    { type: "shared-guideline", targetId: "shared" },
    { type: "owner", targetId: "page" },
    { type: "related-component", targetId: "related", role: "scene-controller" },
  ] },
  { ...node("local", paths.local, "document", "entity", [], "doc-local"), role: "guideline" },
  { ...node("shared", paths.shared, "document", "components", [], "doc-shared"), role: "shared-guideline" },
  { ...node("page", paths.page, "page-version", "pages", ["page-local"]), relations: [{ type: "local-guideline", targetId: "page-local" }] },
  { ...node("page-local", paths.pageLocal, "document", "page", [], "doc-page"), role: "guideline" },
  { ...node("related", paths.related, "component-version", "components", ["related-local"]), relations: [{ type: "local-guideline", targetId: "related-local" }] },
  { ...node("related-local", paths.relatedLocal, "document", "related", [], "doc-related"), role: "guideline" },
  node("unrelated", paths.unrelated, "component-version", "components"),
];

const tree: TreeResponse = { schemaVersion: 1, rootId: "root", selectedNodeId: "selected", nodes, warnings: [] };
const documents: Record<string, DocumentSnapshot> = {};
for (const [id, content] of Object.entries({ "doc-local": "local component body", "doc-shared": "shared body", "doc-page": "page body", "doc-related": "related body" })) {
  documents[id] = { id, nodeId: id, name: "GUIDELINE.md", path: id, mediaType: "text/markdown; charset=utf-8", content, revision: "sha256:" + id, size: content.length, capabilities: { edit: false, createSibling: false } };
}

function transport(overrides: Partial<ContextWorkspaceTransport> = {}): ContextWorkspaceTransport {
  return {
    loadTree: vi.fn(async () => tree),
    loadDocument: vi.fn(async (id: string) => documents[id]),
    ...overrides,
  };
}

const selection: ContextSelection = { kind: "component", id: "SceneNavMenu", version: "v1", sourceFile: "src/app/pages/video-scene-test/v1/components-list.json", blockKey: "SceneNavMenu" };

it("reads Markdown and navigates physical nodes and context relations without edit controls", async () => {
  const api = transport();
  render(<ContextWorkspace selection={selection} transport={api} />);
  expect(await screen.findByText("local component body")).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Сохранить/ })).not.toBeInTheDocument();
  const showSiblings = screen.getByRole("checkbox", { name: "Скрыть соседей" });
  expect(showSiblings).toBeChecked();
  fireEvent.click(showSiblings);

  fireEvent.click(screen.getByRole("button", { name: `Владелец: ${paths.page}` }));
  expect(await screen.findByText("page body")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: `Открыть ${paths.selected}` }));
  expect(await screen.findByText("local component body")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: `Общий guideline: ${paths.shared}` }));
  expect(await screen.findByText("shared body")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: `Открыть ${paths.selected}` }));
  fireEvent.click(screen.getByRole("button", { name: `Связанный компонент — scene-controller: ${paths.related}` }));
  expect(await screen.findByText("related body")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: `Свернуть ${paths.pages}` }));
  expect(screen.queryByRole("button", { name: `Открыть ${paths.pageLocal}` })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: `Развернуть ${paths.pages}` }));
  expect(screen.getByRole("button", { name: `Открыть ${paths.pageLocal}` })).toBeInTheDocument();
  expect(api.loadDocument).toHaveBeenCalledTimes(6);
});

it("closes a document and keeps the component branch highlighted and expanded", async () => {
  const api = transport();
  render(<ContextWorkspace selection={selection} transport={api} />);
  expect(await screen.findByText("local component body")).toBeInTheDocument();
  const anchor = document.querySelector(`li[data-path="${paths.selected}"]`);
  const homeDocument = document.querySelector(`li[data-path="${paths.local}"]`);
  expect(anchor).toHaveAttribute("data-context-anchor", "true");
  expect(homeDocument).toHaveAttribute("data-context-anchor", "true");
  expect(screen.getByRole("button", { name: `Свернуть ${paths.entity}` })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: `Общий guideline: ${paths.shared}` }));
  expect(await screen.findByText("shared body")).toBeInTheDocument();
  expect(anchor).toHaveAttribute("data-context-anchor", "true");
  expect(homeDocument).toHaveAttribute("data-context-anchor", "true");
  const close = screen.getByRole("button", { name: "Закрыть документ" });
  expect(close.closest(".context-workspace__document-meta")).not.toBeNull();
  fireEvent.click(close);
  expect(screen.queryByText("shared body")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Закрыть документ" })).not.toBeInTheDocument();
  expect(screen.getByText("Документ закрыт. Выберите Markdown-документ или версию с локальным guideline.")).toBeInTheDocument();
  expect(anchor).toHaveAttribute("data-context-anchor", "true");

  fireEvent.click(screen.getByRole("button", { name: `Открыть ${paths.selected}` }));
  expect(await screen.findByText("local component body")).toBeInTheDocument();
});

it("hides only unrelated siblings while preserving the complete agent context", async () => {
  const descendant = node("version-readme", `${paths.selected}/README.md`, "document", "selected", [], "doc-version");
  const withDescendant = { ...tree, nodes: [...tree.nodes.map(node => node.id === "selected" ? { ...node, childIds: [descendant.id] } : node), descendant] };
  const api = transport({ loadTree: vi.fn(async () => withDescendant) });
  render(<ContextWorkspace selection={selection} transport={api} />);
  expect(await screen.findByText("local component body")).toBeInTheDocument();
  const hide = screen.getByRole("checkbox", { name: "Скрыть соседей" });
  expect(hide).toBeChecked();
  for (const path of [paths.root, paths.global, paths.frontend, paths.frontendDocument, paths.components, paths.shared, paths.entity, paths.selected, paths.local, descendant.path, paths.page, paths.pageLocal, paths.related, paths.relatedLocal]) {
    expect(screen.getByRole("button", { name: `Открыть ${path}` })).toBeInTheDocument();
  }
  expect(screen.queryByRole("button", { name: `Открыть ${paths.unrelated}` })).not.toBeInTheDocument();
  const global = screen.getByRole("button", { name: `Открыть ${paths.global}` });
  const frontend = screen.getByRole("button", { name: `Открыть ${paths.frontend}` });
  const shared = screen.getByRole("button", { name: `Открыть ${paths.shared}` });
  const entity = screen.getByRole("button", { name: `Открыть ${paths.entity}` });
  expect(global.compareDocumentPosition(frontend) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(shared.compareDocumentPosition(entity) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText("local component body")).toBeInTheDocument();

  const rectangles = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains("context-workspace__tree")) return new DOMRect(0, 0, 300, 100);
    if (this.dataset.nodeId === "selected") return new DOMRect(0, 180, 300, 20);
    return new DOMRect();
  });
  try {
    const treeElement = document.querySelector<HTMLElement>(".context-workspace__tree")!;
    fireEvent.click(screen.getByRole("button", { name: "Перейти к компоненту" }));
    expect(treeElement.scrollTop).toBeGreaterThan(0);
    expect(screen.getByText("local component body")).toBeInTheDocument();
  } finally {
    rectangles.mockRestore();
  }
  fireEvent.click(hide);
  expect(screen.getByRole("button", { name: `Открыть ${paths.unrelated}` })).toBeInTheDocument();
});

it("cancels stale document reads and never applies a late response from another selection", async () => {
  const localV2 = { ...node("local-v2", "mitoderm_fr/src/app/components/SceneNavMenu/v2/GUIDELINE.md", "document", "v2", [], "doc-v2") };
  const versionV2 = { ...node("v2", "mitoderm_fr/src/app/components/SceneNavMenu/v2", "component-version", "entity", ["local-v2"]), relations: [{ type: "local-guideline", targetId: "local-v2" }] };
  const versionV1 = { ...node("selected", paths.selected, "component-version", "entity", ["local"]), relations: [{ type: "local-guideline", targetId: "local" }] };
  const root = { ...node("root", ".", "application", "", ["selected", "v2"]) };
  const localV1 = { ...node("local", paths.local, "document", "selected", [], "doc-local") };
  const raceNodes = [root, versionV1, localV1, versionV2, localV2];
  const pending = new Map<string, { resolve: (document: DocumentSnapshot) => void; signal?: AbortSignal }>();
  const api = transport({
    loadTree: vi.fn(async (value: ContextSelection | null) => ({ ...tree, nodes: raceNodes, selectedNodeId: value?.version === "v2" ? "v2" : "selected" })),
    loadDocument: vi.fn((id: string, signal?: AbortSignal) => new Promise<DocumentSnapshot>(resolve => pending.set(id, { resolve, signal }))),
  });
  const view = render(<ContextWorkspace selection={selection} transport={api} />);
  await waitFor(() => expect(pending.has("doc-local")).toBe(true));
  view.rerender(<ContextWorkspace selection={{ ...selection, version: "v2" }} transport={api} />);
  await waitFor(() => expect(pending.has("doc-v2")).toBe(true));
  expect(pending.get("doc-local")?.signal?.aborted).toBe(true);
  await act(async () => pending.get("doc-v2")?.resolve({ ...documents["doc-local"], id: "doc-v2", content: "version two" }));
  expect(await screen.findByText("version two")).toBeInTheDocument();
  await act(async () => pending.get("doc-local")?.resolve({ ...documents["doc-local"], content: "stale version" }));
  expect(screen.queryByText("stale version")).not.toBeInTheDocument();
  expect(screen.getByText("version two")).toBeInTheDocument();
});

it("shows transport failures and retries the tree explicitly", async () => {
  let attempts = 0;
  const api = transport({ loadTree: vi.fn(async () => { attempts++; if (attempts === 1) throw new Error("offline"); return tree; }) });
  render(<ContextWorkspace selection={selection} transport={api} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("offline");
  fireEvent.click(screen.getByRole("button", { name: "Обновить контекст" }));
  expect(await screen.findByText("local component body")).toBeInTheDocument();
  expect(api.loadTree).toHaveBeenCalledTimes(2);
});
