import { useEffect, useRef, useState } from "react";
import type { FigmaTransferTransport, ImportNode, ImportSource, ImportTree } from "./types";
import "./FigmaMakeTransfer.css";
import { ComponentPreview } from "./ComponentPreview";
import { ElementCapture } from "./ElementCapture";

type Upload = { kind: "zip"; file: File } | { kind: "folder"; files: File[] };
type Props = { transport: FigmaTransferTransport };

export function FigmaMakeTransfer({ transport }: Props) {
  const [tree, setTree] = useState<ImportTree | null>(null);
  const [source, setSource] = useState<ImportSource | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [lastUpload, setLastUpload] = useState<Upload | null>(null);
  const [filter, setFilter] = useState("");
  const uploadRequest = useRef<AbortController | null>(null);
  const sourceRequest = useRef<AbortController | null>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  useEffect(() => { folderInput.current?.setAttribute("webkitdirectory", ""); return () => { uploadRequest.current?.abort(); sourceRequest.current?.abort(); }; }, []);

  async function upload(input: Upload) {
    uploadRequest.current?.abort(); sourceRequest.current?.abort(); setReading(false);
    const controller = new AbortController(); uploadRequest.current = controller;
    setLastUpload(input); setBusy(true); setError("");
    try {
      const imported = input.kind === "zip" ? await transport.uploadArchive(input.file, controller.signal) : await transport.uploadFolder(input.files, controller.signal);
      if (controller.signal.aborted) return;
      setTree(imported); setSource(null); setSelected(null); setFilter(""); setLastUpload(null);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Не удалось загрузить проект");
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }

  async function read(node: ImportNode) {
    if (!tree) return;
    sourceRequest.current?.abort(); const controller = new AbortController(); sourceRequest.current = controller;
    setSelected(node.id); setSource(null); setError("");
    if (!node.text) { setReading(false); return; }
    setReading(true);
    try {
      const result = await transport.loadSource(tree.importId, node.id, controller.signal);
      if (!controller.signal.aborted) setSource(result);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Не удалось прочитать исходник");
    } finally { if (!controller.signal.aborted) setReading(false); }
  }

  const matching = tree?.nodes.filter(node => node.kind === "file" && node.path.toLowerCase().includes(filter.toLowerCase())) ?? [];
  const children = new Map<string, ImportNode[]>();
  for (const node of tree?.nodes ?? []) { const key = node.parentId ?? ""; const group = children.get(key) ?? []; group.push(node); children.set(key, group); }
  function fileButton(node: ImportNode) {
    return <button type="button" aria-pressed={selected === node.id} onClick={() => void read(node)} title={node.path} disabled={busy}>
      <span>{node.name}</span>{node.componentCandidate && <small aria-hidden="true">TSX/JSX</small>}
    </button>;
  }
  function branch(parent = "", depth = 0): React.ReactNode {
    if (depth > 32) return null;
    return <ul>{(children.get(parent) ?? []).map(node => <li key={node.id}>{node.kind === "directory"
      ? <details open><summary>{node.name}</summary>{branch(node.id, depth + 1)}</details>
      : fileButton(node)}</li>)}</ul>;
  }
  const selectedNode = tree?.nodes.find(node => node.id === selected);
  return <div className="figma-transfer">
    <p>Загрузите экспорт проекта, чтобы изучить компоненты и исходники.</p>
    <div className="figma-transfer-picker" onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; }} onDrop={event => {
      event.preventDefault(); if (busy) return;
      const files = Array.from(event.dataTransfer.files);
      if (files.length === 1 && files[0].name.toLowerCase().endsWith(".zip")) void upload({ kind: "zip", file: files[0] });
      else setError("Перетащите один ZIP-архив или используйте «Выбрать папку»");
    }}>
      <span>Перетащите ZIP сюда</span>
      <div className="figma-transfer-actions">
        <label>Выбрать ZIP<input aria-label="Выбрать ZIP" type="file" accept=".zip,application/zip" disabled={busy} onChange={event => {
          const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload({ kind: "zip", file });
        }} /></label>
        <label>Выбрать папку<input ref={folderInput} aria-label="Выбрать папку" type="file" multiple disabled={busy} onChange={event => {
          const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) void upload({ kind: "folder", files });
        }} /></label>
      </div>
      <small>ZIP до 100 MiB · папка до 1 GiB · до 10 000 файлов</small>
    </div>
    {busy && <div role="status"><progress aria-label="Загрузка проекта" /> Загрузка и проверка… <button type="button" onClick={() => { uploadRequest.current?.abort(); setBusy(false); setError("Загрузка отменена. Если сервер уже завершил её, импорт сохранён отдельно от приложения."); }}>Отменить загрузку</button></div>}
    {error && <p role="alert">{error} {lastUpload && !busy && <button type="button" onClick={() => void upload(lastUpload)}>Повторить</button>}</p>}
    {tree && <>
      <p role="status">Импортировано файлов: {tree.nodes.filter(node => node.kind === "file").length}</p>
      <ElementCapture key={tree.importId} importId={tree.importId} sourceRevision={tree.revision} transport={transport} />
      {tree.warnings.length > 0 && <details className="figma-transfer-warnings"><summary>Замечания ({tree.warnings.length})</summary><ul>{tree.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></details>}
      <label>Найти файл<input type="search" value={filter} onChange={event => setFilter(event.target.value)} /></label>
      <div className="figma-transfer-files" role="region" aria-label="Файлы импорта">
        {filter ? <ul>{matching.map(node => <li key={node.id}>{fileButton(node)}</li>)}</ul> : branch()}
        {filter && matching.length === 0 && <p>Файлы не найдены</p>}
      </div>
      {reading && <p role="status">Чтение исходника…</p>}
      {selectedNode?.componentCandidate && !busy && <ComponentPreview key={`${tree.importId}:${selectedNode.id}`} importId={tree.importId} node={selectedNode} nodes={tree.nodes} createPreview={transport.createPreview} />}
      {selectedNode && !selectedNode.text && <p>Изображение сохранено в импорте. Просмотр ресурса будет доступен в preview.</p>}
      {source && <section aria-label="Исходный код"><strong>{source.path}</strong><pre tabIndex={0}><code>{source.content}</code></pre></section>}
      <p className="figma-transfer-note">Импорт сохранён отдельно. Перенос в новую версию появится на следующем этапе.</p>
    </>}
  </div>;
}
