import { editorFetch } from "../auth/api";
import type { FigmaTransferTransport, ImportSource, ImportTree, PreviewSnapshot, SourceProject, ElementSnapshot } from "../../figma-make-transfer";
const base = "/ui-builder/figma-transfer/v1";
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
function tree(value: unknown, expectedId?: string): ImportTree {
  if (!object(value) || typeof value.importId !== "string" || (expectedId && value.importId !== expectedId) || typeof value.hash !== "string" || typeof value.revision !== "string" || !["zip", "folder"].includes(String(value.format)) ||
    !Array.isArray(value.warnings) || !value.warnings.every(item => typeof item === "string") || !Array.isArray(value.nodes) || value.nodes.length > 330000 || !value.nodes.every(node => object(node) &&
      typeof node.id === "string" && typeof node.path === "string" && typeof node.name === "string" && ["directory", "file"].includes(String(node.kind)) &&
      (node.parentId === undefined || typeof node.parentId === "string") && typeof node.size === "number" && Number.isFinite(node.size) && node.size >= 0 && typeof node.text === "boolean" && typeof node.componentCandidate === "boolean")) throw new Error("Сервис вернул некорректный каталог импорта");
  const ids = new Set(value.nodes.map(node => node.id));
  if (ids.size !== value.nodes.length || value.nodes.some(node => node.parentId && (!ids.has(node.parentId) || node.parentId === node.id))) throw new Error("Сервис вернул некорректный каталог импорта");
  return value as unknown as ImportTree;
}
function sourceProject(value: unknown): SourceProject {
  if (!object(value) || typeof value.projectId !== "string" || typeof value.revision !== "string" || typeof value.name !== "string" || typeof value.url !== "string" || typeof value.origin !== "string" || typeof value.importId !== "string" || typeof value.sourceRevision !== "string" || value.runtimeMode !== "external" || typeof value.createdAt !== "string") throw new Error("Сервис вернул некорректную регистрацию проекта");
  return value as unknown as SourceProject;
}
async function request(path: string, options: RequestInit) {
  const response = await editorFetch(base + path, options);
  const value: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(object(value) && object(value.error) && typeof value.error.message === "string" ? value.error.message : `Не удалось обработать импорт (HTTP ${response.status})`);
  return value;
}
function validPath(name: string) {
  return name.length > 0 && name.length <= 512 && !/[\\:\x00-\x1f\x7f]/.test(name) && name.split("/").every(part => part && part !== "." && part !== "..");
}
export const figmaTransferTransport: FigmaTransferTransport = {
  async createPreview(importId, input, signal) {
    const value = await request(`/imports/${encodeURIComponent(importId)}/previews`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),signal});
    if (!object(value) || typeof value.previewId !== "string" || typeof value.html !== "string" || !Array.isArray(value.dependencies) || !value.dependencies.every(item => typeof item === "string") || !Array.isArray(value.diagnostics) || !value.diagnostics.every(item => typeof item === "string")) throw new Error("Сервис вернул некорректное preview");
    return value as unknown as PreviewSnapshot;
  },
  async registerProject(input, signal) {
    const value = await request("/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), signal });
    return sourceProject(value);
  },
  async listProjects(signal) {
    const value = await request("/projects", { signal });
    if (!object(value) || !Array.isArray(value.projects) || value.projects.length > 1000) throw new Error("Сервис вернул некорректный список проектов");
    return value.projects.map(sourceProject);
  },
  async captureElement(input, signal) {
    const value = await request("/captures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), signal });
    if (!object(value) || value.schemaVersion !== 1 || typeof value.snapshotId !== "string" || typeof value.revision !== "string" || value.projectId !== input.projectId || typeof value.html !== "string" || value.html.length > 8 * 1024 ** 2 || typeof value.referencePng !== "string" || !value.referencePng.startsWith("data:image/png;base64,") || value.referencePng.length > 28 * 1024 ** 2 ||
      !object(value.page) || typeof value.page.url !== "string" || value.page.selector !== input.selector || typeof value.page.capturedAt !== "string" ||
      !object(value.viewport) || typeof value.viewport.width !== "number" || typeof value.viewport.height !== "number" || typeof value.viewport.deviceScaleFactor !== "number" ||
      !object(value.bounds) || typeof value.bounds.x !== "number" || typeof value.bounds.y !== "number" || typeof value.bounds.width !== "number" || !Number.isFinite(value.bounds.width) || value.bounds.width <= 0 || typeof value.bounds.height !== "number" || !Number.isFinite(value.bounds.height) || value.bounds.height <= 0 ||
      !Array.isArray(value.diagnostics) || !value.diagnostics.every(item => object(item) && typeof item.code === "string" && typeof item.message === "string" && ["warning", "error"].includes(String(item.severity))) ||
      !object(value.stats) || typeof value.stats.nodes !== "number" || typeof value.stats.resources !== "number" || typeof value.stats.resourceBytes !== "number") throw new Error("Сервис вернул некорректный HTML-снимок");
    return value as unknown as ElementSnapshot;
  },
  async uploadArchive(file, signal) {
    if (file.size > 100 * 1024 * 1024) throw new Error("ZIP превышает лимит 100 MiB");
    const body = new FormData(); body.append("archive", file);
    return tree(await request("/imports", { method: "POST", body, signal }));
  },
  async uploadFolder(files, signal) {
    if (files.length > 10000 || files.reduce((sum, file) => sum + file.size, 0) > 1024 ** 3 || files.some(file => file.size > 64 * 1024 ** 2)) throw new Error("Папка превышает лимиты: 1 GiB, 10 000 файлов, 64 MiB на файл");
    const body = new FormData();
    for (const file of files) {
      const relative = file.webkitRelativePath;
      if (!validPath(relative)) throw new Error("Не удалось определить относительный путь. Выберите папку повторно.");
      body.append("file:" + relative, file);
    }
    return tree(await request("/imports", { method: "POST", body, signal }));
  },
  async loadTree(importId, signal) { return tree(await request(`/imports/${encodeURIComponent(importId)}/tree`, { signal }), importId); },
  async loadSource(importId, nodeId, signal) {
    const value = await request(`/imports/${encodeURIComponent(importId)}/nodes/${encodeURIComponent(nodeId)}/source`, { signal });
    if (!object(value) || value.nodeId !== nodeId || typeof value.path !== "string" || typeof value.content !== "string" || value.mediaType !== "text/plain; charset=utf-8") throw new Error("Сервис вернул некорректный исходник");
    return value as unknown as ImportSource;
  },
};
