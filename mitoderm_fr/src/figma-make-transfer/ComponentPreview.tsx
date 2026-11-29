import { useEffect, useRef, useState } from "react";
import type { FigmaTransferTransport, ImportNode, PreviewSnapshot } from "./types";

type Props = { importId: string; node: ImportNode; nodes: ImportNode[]; createPreview: FigmaTransferTransport["createPreview"] };
export function ComponentPreview({ importId, node, nodes, createPreview }: Props) {
  const [propsText, setPropsText] = useState(() => JSON.stringify(node.name === "ProductMedia.tsx" ? { accent: "teal", alt: "ProductMedia", label: "ProductMedia", sublabel: "Пример данных" } : {}, null, 2));
  const [exportName, setExportName] = useState("default");
  const [imageNodeId, setImageNodeId] = useState("");
  const [preview, setPreview] = useState<PreviewSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [width, setWidth] = useState("100%");
  const controller = useRef<AbortController | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!preview) return;
    let failed = false;
    const timer = window.setTimeout(() => { setStatus(""); setError("Компонент не подтвердил рендер. Проверьте props и зависимости."); }, 8000);
    const receive = (event: MessageEvent) => {
      const data = event.data;
      if (event.source !== frame.current?.contentWindow || !data || data.type !== "figma-preview" || data.previewId !== preview.previewId) return;
      if (data.state === "ready" && !failed) { window.clearTimeout(timer); setStatus("Preview готов"); }
      if (data.state === "error" && typeof data.message === "string") { failed = true; window.clearTimeout(timer); setStatus(""); setError(data.message.slice(0, 2000)); }
    };
    window.addEventListener("message", receive);
    return () => { window.clearTimeout(timer); window.removeEventListener("message", receive); };
  }, [preview]);
  async function build() {
    controller.current?.abort();
    const request = new AbortController(); controller.current = request;
    setError(""); setStatus("");
    let props: Record<string, unknown>;
    try {
      props = JSON.parse(propsText);
      if (!props || Array.isArray(props) || typeof props !== "object") throw new Error();
    } catch { setError("Props должны содержать JSON-объект"); return; }
    setBusy(true); setPreview(null);
    try {
      const result = await createPreview(importId, { nodeId: node.id, exportName, props, ...(imageNodeId ? { imageNodeId } : {}) }, request.signal);
      if (!request.signal.aborted) { setPreview(result); setStatus("Ожидание рендера…"); }
    } catch (cause) { if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : "Не удалось собрать preview"); }
    finally { if (!request.signal.aborted) setBusy(false); }
  }
  return <section className="figma-component-preview" aria-label={`Preview ${node.name}`}>
    <strong>Preview · {node.name}</strong>
    <p>Задайте пример данных для отдельного компонента.</p>
    <label>Экспорт компонента<input value={exportName} onChange={event => setExportName(event.target.value)} placeholder="default" /></label>
    <label>Props (JSON)<textarea rows={6} value={propsText} onChange={event => setPropsText(event.target.value)} spellCheck={false} /></label>
    <label>Изображение для props.image<select value={imageNodeId} onChange={event => setImageNodeId(event.target.value)}>
      <option value="">Из props или без изображения</option>
      {nodes.filter(item => item.kind === "file" && /\.(png|jpe?g|webp|gif|avif|svg|ico)$/i.test(item.name)).map(item => <option key={item.id} value={item.id}>{item.path}</option>)}
    </select></label>
    <div className="figma-transfer-actions">
      <button type="button" disabled={busy} onClick={() => void build()}>{busy ? "Сборка preview…" : preview ? "Обновить preview" : "Открыть preview"}</button>
      {busy && <button type="button" onClick={() => { controller.current?.abort(); setBusy(false); setStatus("Сборка отменена"); }}>Отменить preview</button>}
    </div>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert">{error}</p>}
    {preview && <>
      {preview.diagnostics.map((message, index) => <p key={index}>{message}</p>)}
      <label>Ширина preview<select value={width} onChange={event => setWidth(event.target.value)}><option value="100%">По ширине панели</option><option value="320px">320 px</option><option value="768px">768 px</option></select></label>
      <div className="figma-preview-viewport"><iframe ref={frame} key={preview.previewId} title={`Preview ${node.name}`} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={preview.html} style={{ width }} /></div>
      <details><summary>Использованные файлы ({preview.dependencies.length})</summary><ul>{preview.dependencies.map(name => <li key={name}>{name}</li>)}</ul></details>
    </>}
  </section>;
}
