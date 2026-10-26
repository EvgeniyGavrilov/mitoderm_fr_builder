import type { ComponentType } from "react";
import type { RouteObject } from "react-router";

// JSON содержит данные, а React-компоненты передаются отдельно через реестры.
export type RouteDefinition = {
  id: string;
  label: string;
  path?: string;
  index?: boolean;
  pageId?: string;
  version?: string;
  layoutId?: string;
  children?: readonly RouteDefinition[];
};
export type RouteTreeNode = Omit<RouteDefinition, "children"> & {
  url: string;
  children: RouteTreeNode[];
};
type Registry = Record<string, ComponentType>;

// Полный URL вычисляется из вложенности; отдельно сохранять его не нужно.
export function buildRouteTree(definitions: readonly RouteDefinition[], parent = ""): RouteTreeNode[] {
  return definitions.map(node => {
    const url = [parent.replace(/\/$/, ""), node.path ?? ""].filter(Boolean).join("/") || "/";
    const absolute = url.startsWith("/") ? url : "/" + url;
    return { ...node, url: absolute, children: buildRouteTree(node.children ?? [], absolute) };
  });
}

function validateRoutes(nodes: readonly RouteTreeNode[], pages: Registry, layouts: Registry) {
  const ids = new Set<string>();
  const urls = new Set<string>();
  function visit(node: RouteTreeNode, depth: number) {
    if (!/^[a-z][a-z0-9-]*$/.test(node.id) || ids.has(node.id)) throw new Error(`Invalid or duplicate route id: ${node.id}`);
    ids.add(node.id);
    if (!node.label.trim()) throw new Error(`Missing route label: ${node.id}`);
    if (node.pageId && !Object.hasOwn(pages, node.pageId)) throw new Error(`Unknown page: ${node.pageId}`);
    if (node.layoutId && !Object.hasOwn(layouts, node.layoutId)) throw new Error(`Unknown layout: ${node.layoutId}`);
    if (node.pageId && node.layoutId) throw new Error(`Choose page or layout: ${node.id}`);
    if (node.index && (node.path !== undefined || node.children.length || !node.pageId)) throw new Error(`Invalid index route: ${node.id}`);
    if (depth > 0 && node.path?.startsWith("/")) throw new Error(`Nested route must use a relative path: ${node.id}`);
    if (!node.index && node.path === undefined && !node.layoutId) throw new Error(`Missing route path: ${node.id}`);
    if (!node.pageId && !node.children.length) throw new Error(`Empty route branch: ${node.id}`);
    if (node.path?.includes("*") && node.children.length) throw new Error(`Wildcard cannot have children: ${node.id}`);
    if (node.pageId) {
      // React Router не различает регистр; имя параметра не делает URL уникальным.
      const pattern = node.url.replace(/:[^/]+/g, ":param").replace(/\/$/, "").toLowerCase();
      if (urls.has(pattern)) throw new Error(`Duplicate route URL: ${node.url}`);
      urls.add(pattern);
    }
    node.children.forEach(child => visit(child, depth + 1));
  }
  nodes.forEach(node => visit(node, 0));
}

// Преобразование заменяемо: UI дерева не зависит от формата объектов React Router.
export function buildRoutes(definitions: readonly RouteDefinition[], pages: Registry, layouts: Registry, renderPage?: (node:RouteDefinition)=>ComponentType): RouteObject[] {
  validateRoutes(buildRouteTree(definitions), pages, layouts);
  function convert(node: RouteDefinition): RouteObject {
    if (node.index) return { id: node.id, index: true, Component: renderPage?.(node) ?? pages[node.pageId!] };
    const children = node.children?.map(convert);
    if (node.pageId && children?.length) {
      // Страница списка и detail — соседи в layout. Странице списка не нужен Outlet.
      return {
        id: `${node.id}:branch`, path: node.path,
        children: [{ id: node.id, index: true, Component: renderPage?.(node) ?? pages[node.pageId] }, ...children],
      };
    }
    return {
      id: node.id,
      path: node.path,
      Component: node.pageId ? (renderPage?.(node) ?? pages[node.pageId]) : node.layoutId ? layouts[node.layoutId] : undefined,
      children,
    };
  }
  return definitions.map(convert);
}
