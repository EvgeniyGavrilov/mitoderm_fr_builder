import { afterEach, expect, it, vi } from "vitest";
import { TOKEN_KEY } from "../auth/api";
import { contextWorkspaceTransport } from "./contextWorkspaceTransport";

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

it("uses authenticated same-origin Go routes and validates snapshots", async () => {
  localStorage.setItem(TOKEN_KEY, "editor-jwt");
  const tree = { schemaVersion: 1, rootId: "root", nodes: [], warnings: [] };
  const document = { id: "d_1", nodeId: "n_1", name: "GUIDELINE.md", path: "mitoderm_fr/GUIDELINE.md", mediaType: "text/markdown; charset=utf-8", content: "body", revision: "sha256:abc", size: 4, capabilities: { edit: false, createSibling: false } };
  const fetch = vi.fn(async (input: RequestInfo | URL) => new Response(JSON.stringify(String(input).includes("/documents/") ? document : tree), { headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetch);
  const selection = { kind: "component" as const, id: "SceneNavMenu", version: "v1", sourceFile: "src/app/pages/video-scene-test/v1/components-list.json", blockKey: "SceneNavMenu" };
  await expect(contextWorkspaceTransport.loadTree(selection)).resolves.toEqual(tree);
  await expect(contextWorkspaceTransport.loadDocument("d_1")).resolves.toEqual(document);
  const treeURL = new URL(String(fetch.mock.calls[0][0]), "http://local");
  expect(treeURL.pathname).toBe("/ui-builder/context-workspace/v1/tree");
  expect(treeURL.searchParams.get("id")).toBe("SceneNavMenu");
  expect(treeURL.searchParams.get("sourceFile")).toBe(selection.sourceFile);
  expect(new Headers(fetch.mock.calls[0][1]?.headers).get("Authorization")).toBe("Bearer editor-jwt");
  expect(String(fetch.mock.calls[1][0])).toBe("/ui-builder/context-workspace/v1/documents/d_1");
});

it("rejects malformed data and exposes structured service errors", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ schemaVersion: 2, nodes: [] }), { headers: { "Content-Type": "application/json" } })));
  await expect(contextWorkspaceTransport.loadTree(null)).rejects.toThrow("некорректное дерево");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { code: "invalid_request", message: "bad selection" } }), { status: 400, headers: { "Content-Type": "application/json" } })));
  await expect(contextWorkspaceTransport.loadDocument("bad")).rejects.toThrow("bad selection");
});
