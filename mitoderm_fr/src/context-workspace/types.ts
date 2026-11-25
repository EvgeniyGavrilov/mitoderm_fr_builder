export type ContextSelection = {
  kind: "component" | "page";
  id: string;
  version: string;
  sourceFile?: string;
  blockKey?: string;
};

export type ContextRelation = {
  type: string;
  targetId: string;
  role?: string;
};

export type ContextNode = {
  id: string;
  kind: string;
  title: string;
  path: string;
  parentId?: string;
  childIds: string[];
  documentId?: string;
  role?: string;
  relations?: ContextRelation[];
};

export type ContextWarning = {
  code: string;
  message: string;
  nodeId?: string;
};

export type TreeResponse = {
  schemaVersion: 1;
  rootId: string;
  selectedNodeId?: string;
  nodes: ContextNode[];
  warnings: ContextWarning[];
};

export type DocumentSnapshot = {
  id: string;
  nodeId: string;
  name: string;
  path: string;
  mediaType: string;
  role?: string;
  content: string;
  revision: string;
  size: number;
  capabilities: {
    edit: boolean;
    createSibling: boolean;
  };
};

/** The host supplies transport; the library never imports application authentication or files. */
export interface ContextWorkspaceTransport {
  loadTree(selection: ContextSelection | null, signal?: AbortSignal): Promise<TreeResponse>;
  loadDocument(documentId: string, signal?: AbortSignal): Promise<DocumentSnapshot>;
}
