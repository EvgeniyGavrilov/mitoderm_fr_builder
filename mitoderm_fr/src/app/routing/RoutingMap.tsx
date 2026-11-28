import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useMatches } from "react-router";
import { FolderTree, X } from "lucide-react";
import { useEditorAuthenticated } from "@app/auth/useEditorAuthenticated";
import { useRouteDefinitions, acceptRouteAssignments } from "./assignments";
import { buildRouteTree, type RouteDefinition } from "./model";
import "./RoutingMap.css";
import { RouteBranch } from "./RouteBranch";
import { readVersions, useVersionSnapshot } from "@app/versioning/versions";
import { setHiddenPageBlocksVisible, useHiddenPageBlocksVisible } from "@app/versioning/pageVisibility";

export function RoutingMap({ activeRouteId }: { activeRouteId?: string }) {
  const snapshot = useVersionSnapshot();
  const versions = readVersions(snapshot);
  const [open, setOpen] = useState(false);
  const hiddenBlocksVisible = useHiddenPageBlocksVisible();
  const routes = useRouteDefinitions();
  const setRoutes = acceptRouteAssignments;

  const [editingId, setEditingId] = useState<string | null>(null);
  const tree = useMemo(() => buildRouteTree(routes), [routes]);
  function saved(next: RouteDefinition[]) { setRoutes(next); setEditingId(null); }
  return (
    <Dialog.Root open={open} onOpenChange={next => { setOpen(next); if (!next) setEditingId(null); }}>
      <div className="routing-map-quick-access">
        <label className="routing-map-visibility routing-map-visibility-quick">
          <input type="checkbox" checked={hiddenBlocksVisible} onChange={event => setHiddenPageBlocksVisible(event.currentTarget.checked)} />
          <span>Показать скрытые блоки</span>
        </label>
        <Dialog.Trigger className="routing-map-launcher focus-ring" aria-label="Открыть карту страниц" title="Карта страниц">
          <FolderTree size={21} aria-hidden="true" />
        </Dialog.Trigger>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="routing-map-backdrop" onPointerDown={event => {
          if (event.target === event.currentTarget) setOpen(false);
        }} />
        <Dialog.Content className="routing-map-panel" onOpenAutoFocus={event => {
          const active = document.querySelector<HTMLButtonElement>(
            '.routing-map-panel li[aria-current="page"] > .routing-map-row > .routing-map-card-trigger',
          );
          if (active) {
            event.preventDefault();
            active.focus({ preventScroll: true });
            active.scrollIntoView?.({ block: "nearest" });
          }
        }} onEscapeKeyDown={() => setOpen(false)}>
          <header className="routing-map-header">
            <div>
              <Dialog.Title>Карта роутинга</Dialog.Title>
              <Dialog.Description>Дерево path → Page. Каждый путь отдельно назначает страницу из pages/.</Dialog.Description>
            </div>
            <Dialog.Close className="routing-map-close focus-ring" aria-label="Закрыть карту страниц"><X size={20} /></Dialog.Close>
          </header>
          <label className="routing-map-visibility routing-map-visibility-panel">
            <input type="checkbox" checked={hiddenBlocksVisible} onChange={event => setHiddenPageBlocksVisible(event.currentTarget.checked)} />
            <span>Показать скрытые блоки</span>
          </label>
          <nav className="routing-map-scroll" aria-label="Иерархия страниц">
            <RouteBranch nodes={tree} activeRouteId={activeRouteId} onNavigate={() => setOpen(false)}
              versions={versions} editingId={editingId} onEdit={setEditingId} onLoaded={setRoutes} onSaved={saved} />
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function RoutingMapLauncher() {
  const authenticated = useEditorAuthenticated();
  if (!import.meta.env.DEV || import.meta.env.MODE !== "versions" || !authenticated) return null;
  return <ActiveRoutingMap />;
}

// useMatches вызывается только внутри подключённого data router приложения.
function ActiveRoutingMap() {
  const matches = useMatches();
  return <RoutingMap activeRouteId={matches.at(-1)?.id} />;
}
