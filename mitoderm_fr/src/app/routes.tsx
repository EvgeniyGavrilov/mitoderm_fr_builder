import { createBrowserRouter } from "react-router";
import definitions from "./routing/routes.json";
import { buildRoutes } from "./routing/model";
import { pageRegistry, layoutRegistry } from "./routing/registry";

// Роутер и карта страниц используют один JSON, без дублирования путей.
export const router = createBrowserRouter(buildRoutes(definitions, pageRegistry, layoutRegistry));
