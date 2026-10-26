import { createBrowserRouter } from "react-router";
import { getRouteDefinitions } from "./routing/assignments";
import { pageRoute } from "./routing/PageRoute";
import { buildRoutes } from "./routing/model";
import { pageRegistry, layoutRegistry } from "./routing/registry";

// Роутер и карта страниц используют один JSON, без дублирования путей.
export const router = createBrowserRouter(buildRoutes(getRouteDefinitions(), pageRegistry, layoutRegistry, pageRoute));
