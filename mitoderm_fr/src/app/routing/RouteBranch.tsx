import { Pencil, Plus } from "lucide-react";
import { RouteCard } from "./RouteCard";
import { RouteEditor } from "./RouteEditor";
import { RoutePageSlot } from "./RoutePageSlot";
import type { RouteDefinition, RouteTreeNode } from "./model";

type Props = {
  nodes: readonly RouteTreeNode[];
  activeRouteId?: string;
  versions: Record<string, string>;
  onNavigate: () => void;
  editingId: string | null;
  onEdit: (id: string | null) => void;
  onLoaded: (routes: RouteDefinition[]) => void;
  onSaved: (routes: RouteDefinition[]) => void;
};

// Раскрываем только предков активного пути, чтобы строка была доступна для фокуса.
function containsRoute(nodes: readonly RouteTreeNode[], id?: string): boolean {
  return Boolean(id && nodes.some(node => node.id === id || containsRoute(node.children, id)));
}

export function RouteBranch(props: Props) {
  const { nodes, activeRouteId, versions, onNavigate, editingId, onEdit, onLoaded, onSaved } = props;
  return (
    <ul className="routing-map-tree">
      {nodes.map(node => {
        // У корня index-страница назначена тому же URL /. Показываем её прямо
        // под корневым path, сохраняя ID index-маршрута для будущего Go-запроса.
        const indexPage = node.layoutId && node.path === "/"
          ? node.children.find(child => child.index && child.pageId)
          : undefined;
        const page = node.layoutId ? indexPage : node;
        const children = node.children.filter(child => child !== indexPage);
        return (
        <li className="routing-map-card" key={node.id} data-route-id={node.id} aria-current={node.id === activeRouteId || (indexPage && indexPage.id === activeRouteId) ? "page" : undefined}>
          <RouteCard node={node} page={page} version={page?.pageId ? page.version ?? versions[page.pageId] : undefined}
            onNavigate={onNavigate}
            editing={editingId === node.id}
            treeInitiallyExpanded={Boolean(node.layoutId) || containsRoute(children, activeRouteId)}
            controls={<>
            <div className="routing-map-path-actions">
              <button type="button" className="routing-map-edit focus-ring" aria-label={`Редактировать путь ${node.id}`}
                onClick={() => onEdit(node.id)} disabled={Boolean(node.layoutId)} title={node.layoutId ? "Путь layout фиксирован" : "Изменить path"}>
                <Pencil size={16} aria-hidden="true" />
              </button>
              <button type="button" className="routing-map-edit focus-ring" aria-label={`Добавить subpath к ${node.id}`}
                disabled title="Добавление subpath — следующий этап">
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
          {editingId === node.id && <RouteEditor key={node.id} node={node} onLoaded={onLoaded} onSaved={onSaved} onCancel={() => onEdit(null)} />}
          {node.layoutId && <div className="routing-map-layout"><span>Layout</span><strong>{node.layoutId}</strong></div>}
          {page && <RoutePageSlot node={page} version={page.pageId ? page.version ?? versions[page.pageId] : undefined} onNavigate={onNavigate} />}
            </>}
          >
            {children.length > 0 && <RouteBranch {...props} nodes={children} />}
          </RouteCard>
        </li>
      );
      })}
    </ul>
  );
}
