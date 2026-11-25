import { editorFetch } from "../auth/api";
import type { ContextSelection, ContextWorkspaceTransport, DocumentSnapshot, TreeResponse } from "../../context-workspace";

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === "string");
}

function validTree(value: unknown): TreeResponse {
  const valid = object(value) && value.schemaVersion === 1 && typeof value.rootId === "string" && Array.isArray(value.nodes) && Array.isArray(value.warnings) && value.nodes.every(node =>
    object(node) && typeof node.id === "string" && typeof node.kind === "string" && typeof node.title === "string" && typeof node.path === "string" && strings(node.childIds) &&
    (node.parentId === undefined || typeof node.parentId === "string") && (node.documentId === undefined || typeof node.documentId === "string") &&
    (node.relations === undefined || (Array.isArray(node.relations) && node.relations.every(relation => object(relation) && typeof relation.type === "string" && typeof relation.targetId === "string" && (relation.role === undefined || typeof relation.role === "string"))))
  ) && value.warnings.every(warning => object(warning) && typeof warning.code === "string" && typeof warning.message === "string");
  if (!valid) throw new Error("Сервис вернул некорректное дерево контекста");
  return value as TreeResponse;
}

function validDocument(value: unknown, expectedId: string): DocumentSnapshot {
  const valid = object(value) && value.id === expectedId && typeof value.nodeId === "string" && typeof value.name === "string" && typeof value.path === "string" && value.path.endsWith(".md") &&
    value.mediaType === "text/markdown; charset=utf-8" && typeof value.content === "string" && typeof value.revision === "string" && typeof value.size === "number" && Number.isFinite(value.size) && value.size >= 0 &&
    object(value.capabilities) && typeof value.capabilities.edit === "boolean" && typeof value.capabilities.createSibling === "boolean";
  if (!valid) throw new Error("Сервис вернул некорректный Markdown-документ");
  return value as DocumentSnapshot;
}

function errorMessage(value: unknown) {
  if (!object(value) || !object(value.error)) return "";
  return typeof value.error.message === "string" ? value.error.message : "";
}

async function request<T>(path: string, signal: AbortSignal | undefined, parse: (value: unknown) => T): Promise<T> {
  const response = await editorFetch(path, { signal });
  const value: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(errorMessage(value) || `Не удалось загрузить контекст (HTTP ${response.status})`);
  return parse(value);
}

export const contextWorkspaceTransport: ContextWorkspaceTransport = {
  loadTree(selection, signal) {
    const query = new URLSearchParams();
    if (selection) {
      query.set("kind", selection.kind);
      query.set("id", selection.id);
      query.set("version", selection.version);
      if (selection.sourceFile) query.set("sourceFile", selection.sourceFile);
      if (selection.blockKey) query.set("blockKey", selection.blockKey);
    }
    const suffix = query.size ? `?${query}` : "";
    return request(`/ui-builder/context-workspace/v1/tree${suffix}`, signal, validTree);
  },
  loadDocument(documentId, signal) {
    return request(`/ui-builder/context-workspace/v1/documents/${encodeURIComponent(documentId)}`, signal, value => validDocument(value, documentId));
  },
};
