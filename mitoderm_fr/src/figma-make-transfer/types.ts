export interface ImportNode {
  id: string;
  path: string;
  name: string;
  kind: "directory" | "file";
  parentId?: string;
  size: number;
  text: boolean;
  componentCandidate: boolean;
}
export interface ImportTree {
  importId: string;
  revision: string;
  hash: string;
  format: "zip" | "folder";
  nodes: ImportNode[];
  warnings: string[];
}
export interface ImportSource {
  nodeId: string;
  path: string;
  content: string;
  mediaType: string;
}
export interface FigmaTransferTransport {
  createPreview(importId: string, input: PreviewRequest, signal?: AbortSignal): Promise<PreviewSnapshot>;
  registerProject(input: RegisterProjectRequest, signal?: AbortSignal): Promise<SourceProject>;
  listProjects(signal?: AbortSignal): Promise<SourceProject[]>;
  captureElement(input: CaptureRequest, signal?: AbortSignal): Promise<ElementSnapshot>;
  uploadArchive(file: File, signal?: AbortSignal): Promise<ImportTree>;
  uploadFolder(files: File[], signal?: AbortSignal): Promise<ImportTree>;
  loadTree(importId: string, signal?: AbortSignal): Promise<ImportTree>;
  loadSource(importId: string, nodeId: string, signal?: AbortSignal): Promise<ImportSource>;
}

export interface RegisterProjectRequest {
  name: string;
  url: string;
  importId: string;
  clientOperationId: string;
}
export interface SourceProject {
  projectId: string;
  revision: string;
  name: string;
  url: string;
  origin: string;
  importId: string;
  sourceRevision: string;
  runtimeMode: "external";
  createdAt: string;
}
export interface CaptureRequest {
  projectId: string;
  selector: string;
  clientOperationId: string;
}
export interface ElementSnapshot {
  schemaVersion: 1;
  snapshotId: string;
  revision: string;
  projectId: string;
  sourceRevision?: string;
  page: { url: string; selector: string; capturedAt: string };
  viewport: { width: number; height: number; deviceScaleFactor: number };
  bounds: { x: number; y: number; width: number; height: number };
  html: string;
  referencePng: string;
  diagnostics: Array<{ code: string; message: string; severity: "warning" | "error" }>;
  stats: { nodes: number; resources: number; resourceBytes: number };
}

export interface PreviewRequest {
  nodeId: string;
  exportName: string;
  props: Record<string, unknown>;
  imageNodeId?: string;
}
export interface PreviewSnapshot {
  previewId: string;
  html: string;
  dependencies: string[];
  diagnostics: string[];
}
