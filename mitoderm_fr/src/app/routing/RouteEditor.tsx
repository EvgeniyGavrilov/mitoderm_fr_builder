import { useEffect, useId, useState, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import { editorFetch } from "@app/auth/api";
import { buildRouteTree, type RouteDefinition, type RouteTreeNode } from "./model";

type State = { revision: string; routes: RouteDefinition[] };
function find(nodes: readonly RouteTreeNode[], id: string): RouteTreeNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const child = find(node.children, id);
    if (child) return child;
  }
}

export function RouteEditor({ node, onLoaded, onSaved, onCancel }: {
  node: RouteTreeNode;
  onLoaded: (routes: RouteDefinition[]) => void;
  onSaved: (routes: RouteDefinition[]) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [label, setLabel] = useState(node.label);
  const [path, setPath] = useState(node.path ?? "");
  const [revision, setRevision] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await editorFetch("/ui-builder/routes", { signal: controller.signal });
        if (!response.ok) throw new Error(await response.text());
        const state: State = await response.json();
        const current = find(buildRouteTree(state.routes), node.id);
        if (!current) throw new Error("Route not found");
        if (controller.signal.aborted) return;
        setLabel(current.label); setPath(current.path ?? ""); setRevision(state.revision);
        onLoaded(state.routes);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Cannot load routes");
      }
    })();
    return () => controller.abort();
    // Родитель передаёт стабильный setState; ID определяет редактируемую запись.
  }, [node.id, onLoaded]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !revision) return;
    setBusy(true); setError("");
    try {
      const response = await editorFetch("/ui-builder/routes", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routeId: node.id, label: label.trim(), path: path.trim(), expectedRevision: revision }),
      });
      if (!response.ok) throw new Error(await response.text());
      const state: State = await response.json();
      // Черновик не становится конфигурацией: используем только сохранённый ответ Go.
      onSaved(state.routes);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cannot save route");
    } finally { setBusy(false); }
  }

  return (
    <form className="routing-map-editor" onSubmit={save}>
      {/* Меняем только path; label сохраняется из ответа Go для совместимости API. */}
      <div>
        <label htmlFor={`${id}-path`}>Путь маршрута</label>
        <input id={`${id}-path`} value={path} onChange={event => setPath(event.target.value)}
          disabled={!revision || busy || Boolean(node.layoutId)} spellCheck={false} dir="ltr" />
        <small>Относительно родителя. Пустой путь — index. Имена :параметров сохраняются.</small>
      </div>
      <div className="routing-map-editor-actions">
        <button type="submit" className="focus-ring" aria-label="Сохранить маршрут" disabled={busy || !revision || !label.trim()}><Check size={18} /></button>
        <button type="button" className="focus-ring" aria-label="Отменить изменения маршрута" onClick={onCancel} disabled={busy}><X size={18} /></button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
