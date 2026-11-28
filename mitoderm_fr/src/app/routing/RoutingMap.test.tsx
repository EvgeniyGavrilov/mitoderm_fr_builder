import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter, createMemoryRouter, RouterProvider, Outlet } from "react-router";
import { transferableAbortController } from "node:util";
import definitions from "./routes.json";
import { RoutingMap, RoutingMapLauncher } from "./RoutingMap";
import { PageBlock } from "@app/versioning/PageBlock";

const auth = vi.hoisted(() => ({ authenticated: true }));
vi.mock("@app/auth/useEditorAuthenticated", () => ({ useEditorAuthenticated: () => auth.authenticated }));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); auth.authenticated = true; });

it("synchronizes hidden-block visibility between quick access and the routing panel without Ctrl", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  const user = userEvent.setup();
  render(<MemoryRouter>
    <PageBlock sourceFile="src/app/pages/Test/v1/components-list.json" blockKey="hidden" hidden>
      <section>Hidden route block</section>
    </PageBlock>
    <RoutingMap />
  </MemoryRouter>);
  const quick = screen.getByRole("checkbox", { name: "Показать скрытые блоки" });
  expect(quick).not.toBeChecked();
  expect(screen.queryByText("Hidden route block")).not.toBeInTheDocument();
  await user.click(quick);
  expect(screen.getByText("Hidden route block")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Открыть карту страниц" }));
  const panel = within(screen.getByRole("dialog", { name: "Карта роутинга" }))
    .getByRole("checkbox", { name: "Показать скрытые блоки" });
  expect(panel).toBeChecked();
  await user.click(panel);
  expect(quick).not.toBeChecked();
  expect(screen.queryByText("Hidden route block")).not.toBeInTheDocument();
  fireEvent.keyDown(window, { key: "Control", ctrlKey: true });
  expect(screen.queryByText("Hidden route block")).not.toBeInTheDocument();
  fireEvent.keyUp(window, { key: "Control" });
});

it("offers an empty creator at every expandable level and focuses it from the plus button", async () => {
  const user = userEvent.setup(); const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  render(<MemoryRouter><RoutingMap /></MemoryRouter>);
  await user.click(screen.getByRole('button', { name: 'Открыть карту страниц' }));
  expect(screen.getByRole('form', { name: 'Создать маршрут: root' })).toBeInTheDocument();
  expect(screen.getByRole('form', { name: 'Создать маршрут: site' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Добавить subpath к products' }));
  const products = screen.getByRole('form', { name: 'Создать маршрут: products' });
  await vi.waitFor(() => expect(within(products).getByLabelText('Новый путь')).toHaveFocus());
  await user.click(screen.getByRole('button', { name: 'Добавить subpath к product-exocell-mask' }));
  expect(screen.getByRole('form', { name: 'Создать маршрут: product-exocell-mask' })).toBeInTheDocument();
  expect(screen.queryByRole('form', { name: 'Создать маршрут: products-index' })).not.toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});

it("opens a full-screen map, displays nested pages and highlights the active route", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><RoutingMap activeRouteId="specialist-detail" /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Открыть карту страниц" }));
  const dialog = screen.getByRole("dialog", { name: "Карта роутинга" });
  expect(dialog).toHaveClass("routing-map-panel");
  expect(document.querySelector(".routing-map-backdrop")).toBeInTheDocument();
  const active = within(dialog).getByText("/specialists/:id").closest("li")!;
  expect(active).toHaveAttribute("aria-current", "page");
  expect(active.parentElement?.closest("li")).toHaveAttribute("data-route-id", "specialists");
  expect(within(active).queryByRole("link")).not.toBeInTheDocument();
  expect(within(active).getByRole("button", { name: "Управление path specialist-detail" })).toHaveFocus();
  expect(document.querySelector(".routing-map-card-body")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Дочерние пути products" })).toHaveAttribute("aria-expanded", "false");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Открыть карту страниц" })).toHaveFocus();
});

it("closes with the close button and backdrop", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><RoutingMap /></MemoryRouter>);
  const open = screen.getByRole("button", { name: "Открыть карту страниц" });
  await user.click(open);
  await user.click(screen.getByRole("button", { name: "Закрыть карту страниц" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(open);
  fireEvent.pointerDown(document.querySelector(".routing-map-backdrop")!);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("does not expose the editor launcher on public pages or before login", () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  auth.authenticated = false;
  const view = render(<MemoryRouter><RoutingMapLauncher /></MemoryRouter>);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  auth.authenticated = true;
  vi.stubEnv("DEV", false);
  view.rerender(<MemoryRouter><RoutingMapLauncher /></MemoryRouter>);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("closes on Escape even when an editor listener has already prevented its default action", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><RoutingMap /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Открыть карту страниц" }));
  const listener = (event: KeyboardEvent) => { if (event.key === "Escape") event.preventDefault(); };
  window.addEventListener("keydown", listener, true);
  try {
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  } finally {
    window.removeEventListener("keydown", listener, true);
  }
});

it("opens the authenticated launcher in the data router and navigates from the map", async () => {
  // Node Request принимает свой AbortSignal, а не одноимённый объект jsdom.
  vi.stubGlobal("AbortController", transferableAbortController().constructor);
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  const user = userEvent.setup();
  const router = createMemoryRouter([{
    id: "site", path: "/", Component: () => <><RoutingMapLauncher /><Outlet /></>, children: [
      { id: "home", index: true, Component: () => <h1>Home screen</h1> },
      { id: "events", path: "events", Component: () => <h1>Events screen</h1> },
    ],
  }], { initialEntries: ["/events"] });
  const view = render(<RouterProvider router={router} />);
  await user.click(screen.getByRole("button", { name: "Открыть карту страниц" }));
  expect(screen.getByText("/events").closest("li")).toHaveAttribute("aria-current", "page");
  await user.click(screen.getByRole("link", { name: "/", exact: true }));
  expect(router.state.location.pathname).toBe("/");
  expect(screen.getByRole("heading", { name: "Home screen" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  view.unmount();
  router.dispose();
});

it("edits the route path independently of its assigned page", async () => {
  const user = userEvent.setup();
  const routes = structuredClone(definitions);
  const updated = structuredClone(definitions);
  const events = updated[0].children.find(node => node.id === "events")!;
  events.path = "schedule";
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => new Response(JSON.stringify({
    revision:"r1", routes: init?.method === "PATCH" ? updated : routes,
  })));
  vi.stubGlobal("fetch",fetch);
  render(<MemoryRouter><RoutingMap /></MemoryRouter>);
  await user.click(screen.getByRole("button",{name:"Открыть карту страниц"}));
  await user.click(screen.getByRole("button",{name:"Управление path events"}));
  await user.click(screen.getByRole("button",{name:"Редактировать путь events"}));
  expect(screen.queryByRole("textbox",{name:"Название страницы"})).not.toBeInTheDocument();
  const path = screen.getByRole("textbox",{name:"Путь маршрута"});
  await vi.waitFor(() => expect(path).toBeEnabled());
  await user.clear(path); await user.type(path,"schedule");
  await user.click(screen.getByRole("button",{name:"Сохранить маршрут"}));
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({routeId:"events",label:"Events",path:"schedule",expectedRevision:"r1"});
  expect(await screen.findByRole("link",{name:"Events"})).toHaveAttribute("href","/schedule");
});

it("retains a draft and shows server errors instead of pretending a route was saved", async () => {
  const user = userEvent.setup();
  vi.stubGlobal("fetch",vi.fn(async (_url:string, init?:RequestInit) => init?.method === "PATCH"
    ? new Response("URL already exists",{status:409})
    : new Response(JSON.stringify({revision:"r1",routes:[{id:"events",label:"Events",path:"events",pageId:"Events"}]}))));
  render(<MemoryRouter><RoutingMap /></MemoryRouter>);
  await user.click(screen.getByRole("button",{name:"Открыть карту страниц"}));
  await user.click(screen.getByRole("button",{name:"Управление path events"}));
  await user.click(screen.getByRole("button",{name:"Редактировать путь events"}));
  await vi.waitFor(() => expect(screen.getByRole("textbox",{name:"Путь маршрута"})).toBeEnabled());
  const path=screen.getByRole("textbox",{name:"Путь маршрута"});
  await user.clear(path); await user.type(path,"journal");
  await user.click(screen.getByRole("button",{name:"Сохранить маршрут"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("URL already exists");
  expect(path).toHaveValue("journal");
});

it("keeps route data unchanged until Go confirms the save", async () => {
  const user = userEvent.setup();
  let confirm!: (response: Response) => void;
  const saved = structuredClone(definitions);
  const events = saved[0].children.find(node => node.id === "events")!;
  events.path = "schedule";
  vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => init?.method === "PATCH"
    ? new Promise<Response>(resolve => { confirm = resolve; })
    : Promise.resolve(new Response(JSON.stringify({ revision: "r1", routes: definitions })))));
  render(<MemoryRouter><RoutingMap /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Открыть карту страниц" }));
  await user.click(screen.getByRole("button", { name: "Управление path events" }));
  await user.click(screen.getByRole("button", { name: "Редактировать путь events" }));
  const path = screen.getByRole("textbox", { name: "Путь маршрута" });
  await vi.waitFor(() => expect(path).toBeEnabled());
  await user.clear(path); await user.type(path, "schedule");
  await user.click(screen.getByRole("button", { name: "Сохранить маршрут" }));
  expect(screen.getByRole("link", { name: "Events" })).toHaveAttribute("href", "/events");
  await act(async () => { confirm(new Response(JSON.stringify({ revision: "r2", routes: saved }))); });
  await vi.waitFor(() => expect(screen.getByRole("link", { name: "Events" })).toHaveAttribute("href", "/schedule"));
});

it("makes path the parent row and shows its assigned Page separately with its version", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><RoutingMap /></MemoryRouter>);
  await user.click(screen.getByRole("button",{name:"Открыть карту страниц"}));
  await user.click(screen.getByRole("button",{name:"Управление path journal"}));
  const route = document.querySelector('[data-route-id="journal"]')! as HTMLElement;
  const pathRow = route.querySelector(":scope > .routing-map-row")!;
  expect(within(pathRow).getByText("journal")).toBeInTheDocument();
  expect(within(pathRow).queryByRole("link",{name:"Journal"})).not.toBeInTheDocument();
  const pageSlot = route.querySelector(":scope > .routing-map-card-body > .routing-map-page")! as HTMLElement;
  expect(within(pageSlot).getByRole("link",{name:"Journal"})).toHaveAttribute("href","/journal");
  expect(within(pageSlot).getByText("v1")).toBeInTheDocument();
  expect(within(route).getByRole("button",{name:"Добавить subpath к journal"})).toBeEnabled();
});

it("exposes page tools without sending requests until the user chooses an action", async () => {
  const user = userEvent.setup();
  const listener = vi.fn();
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  window.addEventListener("mitoderm-agent-open", listener);
  try {
    render(<MemoryRouter><RoutingMap /></MemoryRouter>);
    await user.click(screen.getByRole("button", { name: "Открыть карту страниц" }));
    const toggle = screen.getByRole("button", { name: "Управление path events" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const card = document.querySelector<HTMLElement>('[data-route-id="events"]')!;
    expect(within(card).getByRole("link", { name: "Events" })).toBeInTheDocument();
    expect(within(card).getByRole("combobox",{name:"Версия Page для path events"})).toHaveValue("v1");
    expect(within(card).getByRole("button",{name:"Открыть чат агента для Events"})).toBeEnabled();
    expect(within(card).queryByRole("button",{name:"Сохранить назначение Page"})).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
  } finally { window.removeEventListener("mitoderm-agent-open", listener); }
});

it("collapses path controls without hiding neighbouring or child paths", async () => {
  const user=userEvent.setup();
  render(<MemoryRouter><RoutingMap /></MemoryRouter>);
  await user.click(screen.getByRole("button",{name:"Открыть карту страниц"}));
  const toggle=screen.getByRole("button",{name:"Управление path journal"});
  await user.click(toggle);
  expect(screen.getByRole("button",{name:"Редактировать путь journal"})).toBeInTheDocument();
  await user.click(toggle);
  expect(screen.queryByRole("button",{name:"Редактировать путь journal"})).not.toBeInTheDocument();
  expect(screen.queryByRole("button",{name:"Управление path article-detail"})).not.toBeInTheDocument();
  expect(screen.getByRole("button",{name:"Управление path events"})).toBeInTheDocument();
});

it("keeps the root path fixed while exposing its assigned Page actions", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><RoutingMap activeRouteId="home" /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Открыть карту страниц" }));
  await user.click(screen.getByRole("button", { name: "Управление path site" }));
  const root = document.querySelector<HTMLElement>('[data-route-id="site"]')!;
  expect(within(root).getByRole("button", { name: "Редактировать путь site" })).toBeDisabled();
  const slot = root.querySelector<HTMLElement>(":scope > .routing-map-card-body > .routing-map-page")!;
  expect(slot).not.toBeNull();
  expect(within(slot).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
  expect(within(slot).getByRole("button", { name: "Открыть чат агента для Home" })).toBeEnabled();
  expect(root).toHaveAttribute("aria-current", "page");
  expect(document.querySelector('[data-route-id="home"]')).not.toBeInTheDocument();
});

it("toggles the child tree with the arrow independently of the edit card", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><RoutingMap /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Открыть карту страниц" }));
  const card = screen.getByRole("button", { name: "Управление path journal" });
  const arrow = screen.getByRole("button", { name: "Дочерние пути journal" });
  expect(card).toHaveAttribute("aria-expanded", "false");
  expect(arrow).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("button", { name: "Управление path article-detail" })).not.toBeInTheDocument();
  expect(card).toHaveAttribute("aria-expanded", "false");
  await user.click(card.closest(".routing-map-row")!);
  expect(card).toHaveAttribute("aria-expanded", "true");
  expect(arrow).toHaveAttribute("aria-expanded", "false");
  await user.click(arrow);
  expect(screen.getByRole("button", { name: "Управление path article-detail" })).toBeInTheDocument();
  expect(card).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("button", { name: "Дочерние пути events" })).toHaveAttribute("aria-expanded", "false");
});

it("navigates by the URL link without opening the edit card", async () => {
  vi.stubGlobal("AbortController", transferableAbortController().constructor);
  const user = userEvent.setup();
  const router = createMemoryRouter([{
    path: "/", Component: () => <><RoutingMap /><Outlet /></>, children: [
      { index: true, Component: () => <h1>Start</h1> },
      { path: "product/exocell-mask", Component: () => <h1>Exocell destination</h1> },
    ],
  }]);
  render(<RouterProvider router={router} />);
  await user.click(screen.getByRole("button", { name: "Открыть карту страниц" }));
  await user.click(screen.getByRole("button", { name: "Дочерние пути products" }));
  const card = screen.getByRole("button", { name: "Управление path product-exocell-mask" });
  expect(card).toHaveAttribute("aria-expanded", "false");
  await user.click(screen.getByRole("link", { name: "/product/exocell-mask" }));
  expect(router.state.location.pathname).toBe("/product/exocell-mask");
  expect(screen.getByRole("heading", { name: "Exocell destination" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  router.dispose();
});

it("focuses an active branch without opening its children or editing menu on every open", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><RoutingMap activeRouteId="journal" /></MemoryRouter>);
  const open = screen.getByRole("button", { name: "Открыть карту страниц" });
  for (let attempt = 0; attempt < 2; attempt++) {
    await user.click(open);
    const card = screen.getByRole("button", { name: "Управление path journal" });
    expect(card).toHaveFocus();
    expect(card).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "Дочерние пути journal" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Управление path article-detail" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
  }
});
