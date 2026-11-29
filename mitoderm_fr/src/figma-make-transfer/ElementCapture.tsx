import { useEffect, useRef, useState } from "react";
import type { ElementSnapshot, FigmaTransferTransport, SourceProject } from "./types";

type Props = { importId: string; sourceRevision: string; transport: FigmaTransferTransport };
type Busy = "project" | "capture" | "";

function operationId(kind: string) {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${kind}-${id}`;
}

export function ElementCapture({ importId, sourceRevision, transport }: Props) {
  const [url, setUrl] = useState("");
  const [selector, setSelector] = useState("main");
  const [project, setProject] = useState<SourceProject | null>(null);
  const [automatic, setAutomatic] = useState(false);
  const [snapshot, setSnapshot] = useState<ElementSnapshot | null>(null);
  const [busy, setBusy] = useState<Busy>("");
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const discovery = useRef<AbortController | null>(null);
  useEffect(() => {
    const request = new AbortController(); discovery.current = request;
    setProject(null); setUrl(""); setAutomatic(false);
    void transport.listProjects(request.signal).then(projects => {
      if (request.signal.aborted) return;
      const matching = projects.filter(item => item.sourceRevision === sourceRevision).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (matching[0]) { setProject(matching[0]); setUrl(matching[0].url); setAutomatic(true); }
    }).catch(cause => {
      if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : "Не удалось загрузить зарегистрированные URL");
    });
    return () => request.abort();
  }, [importId, sourceRevision, transport]);
  useEffect(() => () => { controller.current?.abort(); discovery.current?.abort(); }, []);

  function begin(kind: Busy) {
    discovery.current?.abort();
    controller.current?.abort();
    controller.current = new AbortController();
    setBusy(kind);
    setError("");
    return controller.current;
  }
  function failed(cause: unknown, request: AbortController, fallback: string) {
    if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : fallback);
  }
  async function register() {
    const request = begin("project");
    setSnapshot(null);
    try {
      const result = await transport.registerProject({ name: "HTML element source", url, importId, clientOperationId: operationId("project") }, request.signal);
      if (!request.signal.aborted) { setProject(result); setUrl(result.url); setAutomatic(false); }
    } catch (cause) { failed(cause, request, "Не удалось зарегистрировать страницу"); }
    finally { if (!request.signal.aborted) setBusy(""); }
  }
  async function capture() {
    if (!project) return;
    const request = begin("capture");
    setSnapshot(null);
    try {
      const result = await transport.captureElement({ projectId: project.projectId, selector, clientOperationId: operationId("capture") }, request.signal);
      if (!request.signal.aborted) setSnapshot(result);
    } catch (cause) { failed(cause, request, "Не удалось захватить HTML-снимок"); }
    finally { if (!request.signal.aborted) setBusy(""); }
  }

  return <section className="figma-element-capture" aria-label="HTML-снимок элемента">
    <strong>HTML-снимок работающей страницы</strong>
    <p>URL подставляется из привязки с тем же source revision. Если её нет, введите адрес запущенной копии вручную.</p>
    <label>URL страницы<input type="url" value={url} disabled={busy !== ""} onChange={event => { discovery.current?.abort(); setUrl(event.target.value); setProject(null); setAutomatic(false); setSnapshot(null); }} placeholder="Введите URL запущенной копии" /></label>
    <div className="figma-transfer-actions">
      <button type="button" disabled={busy !== "" || !url.trim()} onClick={() => void register()}>{busy === "project" ? "Регистрация…" : project ? "Страница зарегистрирована" : "Зарегистрировать страницу"}</button>
    </div>
    {project && <>
      <p className="figma-transfer-note" role="status">Origin: {project.origin} · source revision: {project.sourceRevision.slice(0, 12)}{automatic ? " · URL выбран автоматически" : ""}</p>
      <label>CSS-селектор элемента<input value={selector} disabled={busy !== ""} onChange={event => { setSelector(event.target.value); setSnapshot(null); }} placeholder="main или #product" spellCheck={false} /></label>
      <div className="figma-transfer-actions">
        <button type="button" disabled={busy !== "" || !selector.trim()} onClick={() => void capture()}>{busy === "capture" ? "Захват DOM и стилей…" : snapshot ? "Создать новый снимок" : "Захватить и показать preview"}</button>
        {busy === "capture" && <button type="button" onClick={() => { controller.current?.abort(); setBusy(""); setError("Захват отменён"); }}>Отменить захват</button>}
      </div>
    </>}
    {error && <p role="alert">{error}</p>}
    {snapshot && <div className="figma-snapshot-result" draggable onDragStart={event => {
      event.dataTransfer.effectAllowed = "copy";
      event.dataTransfer.setData("application/x-mitoderm-design-source", JSON.stringify({ kind: "element-snapshot", snapshotId: snapshot.snapshotId, revision: snapshot.revision }));
    }}>
      <div><strong>Snapshot preview</strong> <small>{snapshot.viewport.width}×{snapshot.viewport.height} · {snapshot.stats.nodes} DOM-узлов · {snapshot.stats.resources} ресурсов</small></div>
      <p className="figma-transfer-note">Снимок {snapshot.snapshotId} не выполняет scripts и не обращается к сети. Его можно перетаскивать как источник; создание версии подключается следующим шагом.</p>
      <div className="figma-snapshot-viewport"><iframe title={`HTML-снимок ${snapshot.page.selector}`} sandbox="" referrerPolicy="no-referrer" srcDoc={snapshot.html} style={{ width: snapshot.bounds.width, height: snapshot.bounds.height }} /></div>
      {snapshot.diagnostics.length > 0 && <details className="figma-transfer-warnings" open><summary>Диагностика ({snapshot.diagnostics.length})</summary><ul>{snapshot.diagnostics.map((item, index) => <li key={`${item.code}:${index}`}>{item.code}: {item.message}</li>)}</ul></details>}
      <details className="figma-snapshot-reference"><summary>Контрольный PNG исходного элемента</summary><img src={snapshot.referencePng} alt={`Исходный элемент ${snapshot.page.selector}`} /></details>
    </div>}
  </section>;
}
