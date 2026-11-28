import { FolderTree as SectionIcon } from "lucide-react";
import { useMemo } from "react";
import { ContextWorkspace, type ContextSelection, type ContextWorkspaceTransport } from "../../context-workspace";
import { ChatSection } from "./ChatSection";
import { contextWorkspaceTransport } from "./contextWorkspaceTransport";
import type { RequestContextData } from "./RequestContext";

export function AgentContextWorkspace({ context, transport = contextWorkspaceTransport }: { context: RequestContextData; transport?: ContextWorkspaceTransport }) {
  const selection = useMemo<ContextSelection | null>(() => {
    if (!context.version) return null;
    if (context.kind === "page") {
      return context.entityId ? { kind: "page", id: context.entityId, version: context.version } : null;
    }
    if (!context.componentId) return null;
    return {
      kind: "component", id: context.componentId, version: context.version,
      ...(context.owner?.sourceFile && context.owner.blockKey ? { sourceFile: context.owner.sourceFile, blockKey: context.owner.blockKey } : {}),
    };
  }, [context]);
  if (!selection) return null;
  return <ChatSection icon={SectionIcon} order={4} title="Context Workspace" sectionKey="context-workspace" className="agent-context-workspace" lazy>
    <ContextWorkspace selection={selection} transport={transport} />
  </ChatSection>;
}
