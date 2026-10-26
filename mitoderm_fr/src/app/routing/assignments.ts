import definitions from "./routes.json";
import type { RouteDefinition } from "./model";
import { useSyncExternalStore } from "react";
import { editorFetch } from "@app/auth/api";

type Preview = { pageId: string; version: string };
type AssignmentState = {
  routes: readonly RouteDefinition[];
  listeners: Set<() => void>;
  previews: Record<string, Preview>;
};

// Сохраняем подписчиков при HMR, чтобы не пересоздавать router и чат.
const state: AssignmentState = import.meta.hot?.data?.assignments ?? {
  routes: definitions, listeners: new Set(), previews: {},
};
state.previews ??= {};
function notify() {
  for (const listener of state.listeners) listener();
}
function subscribe(listener: () => void) {
  state.listeners.add(listener);
  return () => { state.listeners.delete(listener); };
}
export function acceptRouteAssignments(routes: readonly RouteDefinition[]) {
  state.routes = routes;
  notify();
}
export function getRouteDefinitions() { return state.routes; }
export function useRouteDefinitions() {
  return useSyncExternalStore(subscribe, getRouteDefinitions, getRouteDefinitions);
}
export function findRoute(nodes: readonly RouteDefinition[], id: string): RouteDefinition | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findRoute(node.children ?? [], id);
    if (found) return found;
  }
}
export async function reloadRouteAssignments() {
  const response = await editorFetch("/ui-builder/routes");
  if (!response.ok) throw new Error(await response.text());
  const result = await response.json();
  if (!Array.isArray(result.routes)) throw new Error("Invalid routes response");
  acceptRouteAssignments(result.routes);
  return result;
}

/** Предпросмотр конкретного назначения не записывает JSON и не меняет рекомендацию. */
export function previewRoute(id: string, value: Preview | null) {
  if (value) state.previews[id] = value;
  else delete state.previews[id];
  notify();
}
export function useRoutePreview(id: string) {
  return useSyncExternalStore(subscribe, () => state.previews[id], () => undefined);
}

// Смена реализации не меняет граф URL. Только изменение графа требует нового router.
function structure(nodes: readonly RouteDefinition[]): unknown {
  return nodes.map(({ id, path, index, layoutId, children }) => ({
    id, path, index, layoutId, children: structure(children ?? []),
  }));
}
if (import.meta.hot?.data) {
  import.meta.hot.data.assignments = state;
  const initialStructure = JSON.stringify(structure(definitions));
  import.meta.hot.accept("./routes.json", module => {
    if (!module) return;
    if (JSON.stringify(structure(module.default)) !== initialStructure) {
      window.location.reload();
      return;
    }
    acceptRouteAssignments(module.default);
  });
}
