import { createElement, type ComponentType } from "react";
import type { RouteDefinition } from "./model";
import { findRoute, useRouteDefinitions, useRoutePreview } from "./assignments";
import { pageRegistry } from "./pageRegistry";

// Версия относится к маршруту; другой маршрут той же страницы остаётся неизменным.
export function pageRoute(node:RouteDefinition):ComponentType {
 return function AssignedPage(){
  const routes=useRouteDefinitions();
  const preview=useRoutePreview(node.id);
  const assignment=preview??findRoute(routes,node.id)??node;
  const Page=assignment.pageId?pageRegistry[assignment.pageId]:undefined;
  return Page?createElement(Page,{__version:assignment.version}):null;
 };
}
