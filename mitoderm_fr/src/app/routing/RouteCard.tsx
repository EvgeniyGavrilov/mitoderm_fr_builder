import { useId, useState, type ReactNode } from "react";
import { ChevronDown, FolderTree, Plus } from "lucide-react";
import { Link } from "react-router";
import type { RouteTreeNode } from "./model";

// Карточка управления и ветка дерева раскрываются независимо; маршруты не меняются.
export function RouteCard({ node, page, version, treeInitiallyExpanded, editing, canCreateChildren, controls, children, onNavigate }: {
  node: RouteTreeNode;
  page?: RouteTreeNode;
  version?: string;
  treeInitiallyExpanded: boolean;
  editing: boolean;
  canCreateChildren?: boolean;
  controls: ReactNode;
  children: ReactNode;
  onNavigate: () => void;
}) {
  const [expanded, setExpanded] = useState(editing);
  const [treeExpanded, setTreeExpanded] = useState(treeInitiallyExpanded);
  const bodyId = useId();
  const treeId = useId();
  const navigable = !/[:*?]/.test(node.url);
  return (
    <>
      <div className="routing-map-row routing-map-card-toggle" data-expanded={expanded}
        onClick={() => setExpanded(previous => !previous)}>
        <button type="button" className="routing-map-card-trigger focus-ring"
          aria-label={`Управление path ${node.id}`} aria-expanded={expanded} aria-controls={bodyId}>
          <FolderTree size={17} aria-hidden="true" />
        </button>
        <span className="routing-map-path">
          <code dir="ltr">{node.index ? "(index)" : node.path ?? "(layout)"}</code>
          {navigable
            ? <Link className="routing-map-url focus-ring" dir="ltr" to={node.url}
                onClick={event => { event.stopPropagation(); onNavigate(); }}>{node.url}</Link>
            : <span className="routing-map-url" dir="ltr">{node.url}</span>}
        </span>
        {page?.pageId && <span className="routing-map-card-preview">{page.pageId}{version && <span className="routing-map-version">{version}</span>}</span>}
        {canCreateChildren && <button type="button" className="routing-map-edit focus-ring" aria-label={`Добавить subpath к ${node.id}`} title="Добавить вложенный маршрут" onClick={event => {
          event.stopPropagation(); setTreeExpanded(true);
          requestAnimationFrame(() => {
            const field = document.getElementById(treeId)?.querySelector<HTMLInputElement>(':scope > ul > .routing-map-create-slot input');
            field?.scrollIntoView?.({ block: 'nearest' }); field?.focus({ preventScroll: true });
          });
        }}><Plus size={16} aria-hidden="true" /></button>}
        {children && <button type="button" className="routing-map-tree-toggle focus-ring"
          aria-label={`Дочерние пути ${node.id}`} aria-expanded={treeExpanded} aria-controls={treeId}
          onClick={event => { event.stopPropagation(); setTreeExpanded(previous => !previous); }}>
          <ChevronDown className="routing-map-chevron" size={18} aria-hidden="true" />
        </button>}
      </div>
      {expanded && <div id={bodyId} className="routing-map-card-body">{controls}</div>}
      {children && <div id={treeId} hidden={!treeExpanded}>{children}</div>}
    </>
  );
}
