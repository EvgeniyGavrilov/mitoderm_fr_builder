import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ContextWorkspaceTransport } from "../../context-workspace";
import { AgentContextWorkspace } from "./AgentContextWorkspace";
import { ChatSection, ChatSections, ChatSectionNavigation } from "./ChatSection";
import type { RequestContextData } from "./RequestContext";

const context: RequestContextData = {
  componentId: "SceneNavMenu", version: "v1", componentPath: "SceneNavMenu/v1",
  guidelinePath: "src/app/components/GUIDELINES.md", prompts: [],
  owner: { sourceFile: "src/app/pages/video-scene-test/v1/components-list.json", blockKey: "SceneNavMenu", expectedVersion: "v1" },
};

function transport(): ContextWorkspaceTransport {
  return {
    loadTree: vi.fn(async () => ({
      schemaVersion: 1, rootId: "root", selectedNodeId: "version", warnings: [],
      nodes: [
        { id: "root", kind: "application", title: "Mitoderm", path: ".", childIds: ["version"] },
        { id: "version", kind: "component-version", title: "v1", path: "mitoderm_fr/src/app/components/SceneNavMenu/v1", parentId: "root", childIds: ["local"], relations: [{ type: "local-guideline", targetId: "local" }] },
        { id: "local", kind: "document", title: "GUIDELINE.md", path: "mitoderm_fr/src/app/components/SceneNavMenu/GUIDELINE.md", parentId: "version", childIds: [], documentId: "doc" },
      ],
    })),
    loadDocument: vi.fn(async () => ({ id: "doc", nodeId: "local", name: "GUIDELINE.md", path: "local", mediaType: "text/markdown; charset=utf-8", content: "agent workspace body", revision: "r1", size: 20, capabilities: { edit: false, createSibling: false } })),
  };
}

it("loads the workspace only after opening its section and maps the existing agent owner", async () => {
  const api = transport();
  render(<ChatSections initialSection="Чат"><ChatSectionNavigation /><AgentContextWorkspace context={context} transport={api} /><ChatSection title="Чат">Chat</ChatSection></ChatSections>);
  expect(api.loadTree).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Context Workspace" }));
  expect(await screen.findByText("agent workspace body")).toBeInTheDocument();
  expect(api.loadTree).toHaveBeenCalledWith({ kind: "component", id: "SceneNavMenu", version: "v1", sourceFile: context.owner?.sourceFile, blockKey: "SceneNavMenu" }, expect.any(AbortSignal));
});

it("supports page selection and hides the workspace without an entity version", () => {
  const api = transport();
  const page: RequestContextData = { kind: "page", entityId: "video-scene-test", entityPath: "video-scene-test/v1", componentId: null, componentPath: null, version: "v1", guidelinePath: "src/app/pages/GUIDELINES.md", prompts: [] };
  const view = render(<ChatSections><ChatSectionNavigation /><AgentContextWorkspace context={page} transport={api} /></ChatSections>);
  fireEvent.click(screen.getByRole("button", { name: "Context Workspace" }));
  expect(api.loadTree).toHaveBeenCalledWith({ kind: "page", id: "video-scene-test", version: "v1" }, expect.any(AbortSignal));
  view.rerender(<ChatSections><ChatSectionNavigation /><AgentContextWorkspace context={{ ...page, version: null }} transport={api} /></ChatSections>);
  expect(screen.queryByRole("button", { name: "Context Workspace" })).not.toBeInTheDocument();
});
