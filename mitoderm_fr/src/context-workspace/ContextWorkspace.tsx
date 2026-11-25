import { useEffect, useMemo, useRef, useState } from "react";
import type { ContextNode, ContextSelection, ContextWorkspaceTransport, DocumentSnapshot, TreeResponse } from "./types";
import "./ContextWorkspace.css";

export type ContextWorkspaceProps = {
  selection: ContextSelection | null;
  transport: ContextWorkspaceTransport;
  title?: string;
  className?: string;
};

function relationLabel(type: string, role?: string) {
  if (type === "owner") return "Владелец";
  if (type === "shared-guideline") return "Общий guideline";
  if (type === "local-guideline") return "Локальный guideline";
  if (type === "related-component") return `Связанный компонент${role ? ` — ${role}` : ""}`;
  return type;
}

export function ContextWorkspace({ selection, transport, title = "Context Workspace", className = "" }: ContextWorkspaceProps) {
  const selectionKey = JSON.stringify(selection);
  const previousSelection = useRef<string | null>(null);
  const treeRef = useRef<HTMLElement | null>(null);
  const [tree, setTree] = useState<TreeResponse | null>(null);
  const [treeLoading, setTreeLoading] = useState(true);
  const [treeError, setTreeError] = useState("");
  const [reload, setReload] = useState(0);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [focusedID, setFocusedID] = useState("");
  const [snapshot, setSnapshot] = useState<DocumentSnapshot | null>(null);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const [dismissedNodeID, setDismissedNodeID] = useState("");
  const [hideSiblings, setHideSiblings] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const selectionChanged = previousSelection.current !== selectionKey;
    setTree(null);
    setSnapshot(null);
    setFocusedID("");
    setDismissedNodeID("");
    setTreeError("");
    setTreeLoading(true);
    void transport.loadTree(selection, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      const available = new Map(result.nodes.map(node => [node.id, node]));
      const defaultFocus = result.selectedNodeId && available.has(result.selectedNodeId)
        ? result.selectedNodeId
        : result.nodes.find(node => node.path === "README.md")?.id ?? result.rootId;
      setTree(result);
      setFocusedID(current => !selectionChanged && available.has(current) ? current : defaultFocus);
      setExpanded(previous => {
        const next = new Set([...previous].filter(id => available.has(id)));
        let current = available.get(defaultFocus);
        const visited = new Set<string>();
        while (current && !visited.has(current.id)) {
          next.add(current.id);
          visited.add(current.id);
          current = current.parentId ? available.get(current.parentId) : undefined;
        }
        next.add(result.rootId);
        return next;
      });
      previousSelection.current = selectionKey;
    }).catch(error => {
      if (!controller.signal.aborted) setTreeError(error instanceof Error ? error.message : String(error));
    }).finally(() => {
      if (!controller.signal.aborted) setTreeLoading(false);
    });
    return () => controller.abort();
  }, [transport, selectionKey, reload]);

  const nodes = useMemo(() => new Map(tree?.nodes.map(node => [node.id, node]) ?? []), [tree]);
  const anchor = tree?.selectedNodeId ? nodes.get(tree.selectedNodeId) : undefined;
  const homeDocumentID = anchor?.relations?.find(relation => relation.type === "local-guideline")?.targetId;
  const focused = focusedID ? nodes.get(focusedID) : undefined;
  const readingNode = useMemo(() => {
    if (!focused) return undefined;
    if (focused.documentId) return focused;
    const local = focused.relations?.find(relation => relation.type === "local-guideline");
    return local ? nodes.get(local.targetId) : undefined;
  }, [focused, nodes]);

  const requiredExpanded = useMemo(() => {
    const required = new Set<string>();
    const visited = new Set<string>();
    let current = anchor;
    while (current && !visited.has(current.id)) {
      required.add(current.id);
      visited.add(current.id);
      current = current.parentId ? nodes.get(current.parentId) : undefined;
    }
    return required;
  }, [anchor, nodes]);

  const visibleNodeIDs = useMemo(() => {
    if (!hideSiblings || !anchor) return null;
    const visible = new Set<string>();
    const lineageVisited = new Set<string>();
    const descendantVisited = new Set<string>();
    const contextVisited = new Set<string>();
    const addLineage = (id: string) => {
      let current = nodes.get(id);
      while (current && !lineageVisited.has(current.id)) {
        lineageVisited.add(current.id);
        visible.add(current.id);
        for (const childID of current.childIds) {
          if (nodes.get(childID)?.kind === "document") visible.add(childID);
        }
        current = current.parentId ? nodes.get(current.parentId) : undefined;
      }
    };
    const addDescendants = (id: string) => {
      if (descendantVisited.has(id)) return;
      descendantVisited.add(id);
      visible.add(id);
      nodes.get(id)?.childIds.forEach(addDescendants);
    };
    const addContext = (id: string) => {
      if (contextVisited.has(id) || !nodes.has(id)) return;
      contextVisited.add(id);
      addLineage(id);
      addDescendants(id);
      nodes.get(id)?.relations?.forEach(relation => addContext(relation.targetId));
    };
    addContext(anchor.id);
    if (homeDocumentID) addContext(homeDocumentID);
    return visible;
  }, [hideSiblings, anchor, homeDocumentID, nodes]);

  useEffect(() => {
    if (!visibleNodeIDs) return;
    setExpanded(previous => {
      const next = new Set(previous);
      for (const id of visibleNodeIDs) next.add(id);
      return next;
    });
  }, [visibleNodeIDs]);

  useEffect(() => {
    const controller = new AbortController();
    setSnapshot(null);
    setDocumentError("");
    if (!readingNode?.documentId || readingNode.id === dismissedNodeID) {
      setDocumentLoading(false);
      return () => controller.abort();
    }
    const documentId = readingNode.documentId;
    setDocumentLoading(true);
    void transport.loadDocument(documentId, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (result.id !== documentId) throw new Error("Сервис вернул другой документ");
      setSnapshot(result);
    }).catch(error => {
      if (!controller.signal.aborted) setDocumentError(error instanceof Error ? error.message : String(error));
    }).finally(() => {
      if (!controller.signal.aborted) setDocumentLoading(false);
    });
    return () => controller.abort();
  }, [transport, readingNode, dismissedNodeID]);

  function reveal(id: string) {
    setExpanded(previous => {
      const next = new Set(previous);
      const visited = new Set<string>();
      let current = nodes.get(id);
      while (current && !visited.has(current.id)) {
        next.add(current.id);
        visited.add(current.id);
        current = current.parentId ? nodes.get(current.parentId) : undefined;
      }
      return next;
    });
  }

  function navigate(id: string) {
    setDismissedNodeID("");
    setFocusedID(id);
    reveal(id);
  }

  function closeDocument() {
    if (!readingNode) return;
    setSnapshot(null);
    setDocumentError("");
    setDocumentLoading(false);
    setDismissedNodeID(readingNode.id);
  }

  function scrollToAnchor() {
    if (!anchor) return;
    reveal(anchor.id);
    const container = treeRef.current;
    const item = container?.querySelector<HTMLElement>(`[data-node-id="${anchor.id}"]`);
    if (!container || !item) return;
    const containerBox = container.getBoundingClientRect();
    const itemBox = item.getBoundingClientRect();
    if (itemBox.top < containerBox.top) {
      container.scrollTop -= containerBox.top - itemBox.top + 8;
    } else if (itemBox.bottom > containerBox.bottom) {
      container.scrollTop += itemBox.bottom - containerBox.bottom + 8;
    }
  }

  function renderNode(node: ContextNode) {
    if (visibleNodeIDs && !visibleNodeIDs.has(node.id)) return null;
    const children = node.childIds.map(id => nodes.get(id)).filter((child): child is ContextNode => !!child && (!visibleNodeIDs || visibleNodeIDs.has(child.id)));
    const hasChildren = children.length > 0;
    const required = requiredExpanded.has(node.id);
    const isExpanded = required || expanded.has(node.id);
    const isAnchor = anchor?.id === node.id || homeDocumentID === node.id;
    return <li key={node.id} role="treeitem" aria-selected={focusedID === node.id} aria-expanded={hasChildren ? isExpanded : undefined} data-path={node.path} data-kind={node.kind} data-node-id={node.id} data-context-anchor={isAnchor ? "true" : undefined}>
      <div className="context-workspace__node-row">
        {hasChildren ? <button type="button" className="context-workspace__expander" aria-label={`${isExpanded ? "Свернуть" : "Развернуть"} ${node.path}`} title={required ? "Ветвь выбранного компонента всегда открыта" : undefined} disabled={required} onClick={() => setExpanded(previous => {
          if (required) return previous;
          const next = new Set(previous);
          if (next.has(node.id)) next.delete(node.id); else next.add(node.id);
          return next;
        })}>{isExpanded ? "−" : "+"}</button> : <span className="context-workspace__spacer" aria-hidden="true" />}
        <button type="button" className="context-workspace__node" aria-label={`Открыть ${node.path}`} title={isAnchor ? "Основной контекст выбранного компонента" : undefined} onClick={() => navigate(node.id)}>{node.title}</button>
      </div>
      {hasChildren && isExpanded && <ul role="group">{children.map(renderNode)}</ul>}
    </li>;
  }

  const root = tree ? nodes.get(tree.rootId) : undefined;
  const anchorTarget = selection?.kind === "page" ? "странице" : "компоненту";
  return <div className={`context-workspace ${className}`}>
    <div className="context-workspace__header">
      <strong>{title}</strong>
      <button type="button" aria-label="Обновить контекст" disabled={treeLoading} onClick={() => setReload(value => value + 1)}>Обновить</button>
    </div>
    {tree && anchor && <div className="context-workspace__tools">
      <label><input type="checkbox" checked={hideSiblings} onChange={event => setHideSiblings(event.target.checked)} />Скрыть соседей</label>
      <button type="button" aria-label={`Перейти к ${anchorTarget}`} onClick={scrollToAnchor}>К {anchorTarget}</button>
    </div>}
    {treeLoading && <p role="status">Загрузка дерева контекста…</p>}
    {treeError && <p role="alert">{treeError}</p>}
    {tree && <div className="context-workspace__body">
      <nav ref={treeRef} className="context-workspace__tree" aria-label="Дерево контекста">
        {tree.warnings.length > 0 && <ul className="context-workspace__warnings" aria-label="Предупреждения контекста">{tree.warnings.map((warning, index) => <li key={`${warning.code}-${index}`}>{warning.message}</li>)}</ul>}
        {root ? <ul role="tree">{renderNode(root)}</ul> : <p>Дерево контекста пусто.</p>}
      </nav>
      <section className="context-workspace__reader" aria-label="Содержимое контекста">
        {focused?.relations && focused.relations.length > 0 && <div className="context-workspace__relations" aria-label="Связанный контекст">
          {focused.relations.map(relation => {
            const target = nodes.get(relation.targetId);
            return target ? <button type="button" key={`${relation.type}-${relation.targetId}-${relation.role ?? ""}`} aria-label={`${relationLabel(relation.type, relation.role)}: ${target.path}`} onClick={() => navigate(target.id)}>{relationLabel(relation.type, relation.role)}: {target.title}</button> : null;
          })}
        </div>}
        {documentLoading && <p role="status">Чтение Markdown…</p>}
        {documentError && <p role="alert">{documentError}</p>}
        {snapshot ? <>
          <div className="context-workspace__document-meta">
            <div className="context-workspace__document-description"><strong>{snapshot.name}</strong><code>{snapshot.path}</code></div>
            <button type="button" className="context-workspace__close" aria-label="Закрыть документ" onClick={closeDocument}>×</button>
          </div>
          <pre className="context-workspace__content" aria-label="Содержимое Markdown" tabIndex={0}>{snapshot.content}</pre>
        </> : !documentLoading && !documentError && <p className="context-workspace__empty">{dismissedNodeID ? "Документ закрыт. Выберите Markdown-документ или версию с локальным guideline." : "Выберите Markdown-документ или версию с локальным guideline."}</p>}
      </section>
    </div>}
  </div>;
}
