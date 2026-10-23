import { useEffect, useId, useState } from "react";
import { ExternalLink, FileText } from "lucide-react";
import { Link } from "react-router";
import type { RouteTreeNode } from "./model";
import { pageRegistry } from "./pageRegistry";

// Первый этап: текущая Page и расположение будущих действий. Сохранения здесь нет.
export function RoutePageSlot({ node, version, onNavigate }: {
  node: RouteTreeNode;
  version?: string;
  onNavigate: () => void;
}) {
  const id = useId();
  const [draftPageId, setDraftPageId] = useState(node.pageId ?? "");
  const pages = Object.keys(pageRegistry).sort();
  const dirty = draftPageId !== (node.pageId ?? "");
  useEffect(() => setDraftPageId(node.pageId ?? ""), [node.pageId]);
  return (
    <div className="routing-map-page" data-page-id={node.pageId}>
      <div className="routing-map-page-current">
        <FileText size={16} aria-hidden="true" />
        <label htmlFor={id} className="routing-map-page-kind">Page</label>
        <div className="routing-map-page-name">
          <select id={id} aria-label={`Page для path ${node.id}`} value={draftPageId}
            onChange={event => setDraftPageId(event.target.value)}>
            {!node.pageId && <option value="" disabled>Не назначена</option>}
            {pages.map(pageId => <option key={pageId} value={pageId}>{pageId}</option>)}
          </select>
        </div>
        {node.pageId && version && <span className="routing-map-version">{version}</span>}
        {node.pageId && !/[:*?]/.test(node.url) && <Link to={node.url} onClick={onNavigate}
          className="routing-map-edit focus-ring" aria-label={node.pageId} title="Открыть текущую страницу">
          <ExternalLink size={16} aria-hidden="true" />
        </Link>}
      </div>
      {dirty && <p className="routing-map-action-note" role="status">Не сохранено. Назначение Page через Go подключим на следующем этапе.</p>}
      <div className="routing-map-page-actions" aria-label={`Действия Page для ${node.id}`}>
        <button type="button" disabled title="Этап 2: выбор Page через Go">Сохранить назначение Page</button>
        <button type="button" disabled title="Этап 4: создание Page из шаблона">Создать Page</button>
        <button type="button" disabled title="Этап 5: новая версия через чат агента">Новая версия Page</button>
      </div>
      <p className="routing-map-action-note">Действия подключим последовательно на следующих этапах.</p>
    </div>
  );
}
