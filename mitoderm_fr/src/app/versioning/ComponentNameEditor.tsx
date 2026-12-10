import { useId, useRef, useState } from "react";
import { Pencil, Save, X, LoaderCircle } from "lucide-react";
import { editorFetch } from "../auth/api";
import { validateComponentName } from "./ComponentBuilder/name";
import { VersionControlError } from './VersionControlError';

// Редактор меняет технический ID только через защищённый Go endpoint.
export function ComponentNameEditor({ componentId, versions, onRenamed }: {
  componentId: string;
  versions: Readonly<Record<string, string>>;
  onRenamed: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(componentId);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState("");
  const pending = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const error = validateComponentName(componentId, name, versions) ?? serverError;
  const cancel = () => {
    if (pending.current) return;
    setName(componentId);
    setServerError("");
    setEditing(false);
  };
  const save = async () => {
    if (pending.current || error || name === componentId) return;
    pending.current = true;
    setBusy(true);
    try {
      const response = await editorFetch("/ui-builder/components/rename", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ componentId, newName: name }),
      });
      if (!response.ok) throw new Error(await response.text());
      const result = await response.json();
      if (result.componentId !== name) throw new Error("Сервер вернул неожиданное имя");
      onRenamed(result.componentId);
    } catch (cause) {
      setServerError(cause instanceof Error ? cause.message : "Не удалось сохранить имя");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  if (!editing) return <button type="button" className="focus-ring" aria-label="Переименовать компонент"
    title="Переименовать компонент" onClick={() => setEditing(true)}><Pencil size={18} aria-hidden="true" /></button>;
  return <div style={{ display: "grid", gap: 4, cursor: "default" }}>
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <input ref={inputRef} autoFocus aria-label="Новое имя компонента" value={name} disabled={busy}
        aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
        className="focus-ring rounded border px-2 py-1"
        style={{ color: "var(--mito-cream)", background: "var(--mito-black)", width: "min(22rem, 50vw)" }}
        onChange={event => { setName(event.target.value); setServerError(""); }}
        onKeyDown={event => {
          event.stopPropagation();
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") { event.preventDefault(); cancel(); }
          if (event.key === "Enter") { event.preventDefault(); void save(); }
        }} />
      <button type="button" className="focus-ring" aria-label="Сохранить имя" title="Сохранить имя"
        disabled={busy || Boolean(error) || name === componentId} onClick={() => void save()}>
        {busy ? <LoaderCircle size={18} aria-hidden="true" /> : <Save size={18} aria-hidden="true" />}
      </button>
      <button type="button" className="focus-ring" aria-label="Отменить переименование" title="Отменить переименование" disabled={busy} onClick={cancel}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>
    {error && <VersionControlError id={errorId} anchor={inputRef}>{error}</VersionControlError>}
  </div>;
}
