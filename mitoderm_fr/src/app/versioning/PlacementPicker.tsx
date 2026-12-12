import { useEffect, useRef, useState } from "react";
import { useComponentCatalog } from "@app/components/registry";
import { Check, LoaderCircle } from "lucide-react";
import { editorFetch } from "@app/auth/api";
import { L, useLang } from "@i18n/i18n";
import type { ComponentPlacement, PlacementPreview } from "./ComponentPlacement";
import { VersionControlError } from './VersionControlError';
import { ComponentDelete } from './ComponentDelete';

type Props = { componentId: string; versions: readonly string[]; placement: ComponentPlacement; currentVersion?: string; onSaved: (id: string, version: string) => void; onPreview?: (choice: PlacementPreview | null) => void; onPlacedDeleted?: () => void };
const controlStyle = { backgroundColor: "var(--mito-black)", color: "var(--mito-gold)", borderColor: "var(--mito-hairline-cream)" };

/** Preview обновляет только реализацию. Confirm через Go сохраняет назначение. */
export function PlacementPicker({ componentId, versions, placement, currentVersion, onSaved, onPreview, onPlacedDeleted }: Props) {
  const { tr } = useLang();
  const catalog = useComponentCatalog();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const busy = saving || deleting;
  const pending = useRef(false);
  const componentSelect = useRef<HTMLSelectElement>(null);
  const committed = useRef(false);
  useEffect(() => () => { if (!committed.current) onPreview?.(null); }, [onPreview]);
  const externalVersion = placement.version && versions.includes(placement.version) ? placement.version : currentVersion ?? versions[0];
  const persistedKey = JSON.stringify([componentId, placement.sourceFile, placement.blockKey, placement.version, externalVersion]);
  const observedPlacement = useRef(persistedKey);
  const [saved, setSaved] = useState({ id: componentId, version: externalVersion, expectedVersion: placement.version ?? "" });
  const [choice, setChoice] = useState({ id: saved.id, version: saved.version });

  useEffect(() => {
    if (observedPlacement.current === persistedKey) return;
    observedPlacement.current = persistedKey;
    // Go may publish/activate a version while this menu remains open. The next
    // confirmation must compare against that new saved placement, not its mount-time value.
    const next = { id: componentId, version: externalVersion };
    setSaved({ ...next, expectedVersion: placement.version ?? "" });
    setChoice(next);
    setError("");
    committed.current = false;
    onPreview?.(null);
  }, [persistedKey, componentId, externalVersion, placement.version, onPreview]);

  const remaining = catalog.filter(item => !deletedIds.includes(item.id));
  const components = remaining.some(item => item.id === saved.id) ? remaining : [{ id: saved.id, versions: [...versions], defaultVersion: saved.version }, ...remaining];
  const available = components.find(item => item.id === choice.id)?.versions ?? [];
  const changed = choice.id !== saved.id || choice.version !== saved.version;
  const chooseComponent = (id: string) => {
    if (busy) return;
    const item = components.find(item => item.id === id);
    if (!item) return;
    const next = { id, version: id === saved.id ? saved.version : item.defaultVersion };
    committed.current = false;
    setChoice(next);
    onPreview?.(next.id === saved.id && next.version === saved.version ? null : { componentId: next.id, version: next.version });
    setError("");
  };

  function deleted() {
    if (choice.id === saved.id) {
      if (onPlacedDeleted) onPlacedDeleted(); else window.location.reload();
      return;
    }
    setDeletedIds(ids => [...ids, choice.id]);
    setChoice({ id: saved.id, version: saved.version });
    committed.current = false;
    setError("");
    onPreview?.(null);
  }

  async function confirm() {
    if (pending.current || deleting || !changed) return;
    pending.current = true; setSaving(true); setError("");
    try {
      const response = await editorFetch("/ui-builder/components/placements/version", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceComponentId: saved.id, componentId: choice.id, sourceVersion: saved.version, version: choice.version,
          placement: { sourceFile: placement.sourceFile, blockKey: placement.blockKey, expectedVersion: saved.expectedVersion } }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      if (result.component !== choice.id || result.version !== choice.version) throw new Error("Unexpected assignment");
      committed.current = true;
      setSaved({ ...choice, expectedVersion: choice.version });
      onSaved(choice.id, choice.version);
    } catch {
      setError(tr(L("Could not save the component. Try again.", "Не удалось сохранить компонент. Повторите попытку.", "שמירת הרכיב נכשלה. נסו שוב.")));
    } finally { pending.current = false; setSaving(false); }
  }

  return <>
    {remaining.some(item => item.id === choice.id) && <ComponentDelete key={choice.id} componentId={choice.id} disabled={saving} onBusyChange={setDeleting} onDeleted={deleted} />}
    <select ref={componentSelect} title={tr(L("Component", "Компонент", "רכיב"))} aria-label={tr(L("Component", "Компонент", "רכיב"))} value={choice.id} disabled={busy} onChange={event => chooseComponent(event.target.value)} className="version-tools-component-select focus-ring rounded border px-3 py-2" style={controlStyle}>
      {components.map(item => <option key={item.id} value={item.id}>{item.id}</option>)}
    </select>
    <select title={tr(L("Component version", "Версия компонента", "גרסת רכיב"))} aria-label={tr(L("Component version", "Версия компонента", "גרסת רכיב"))} value={choice.version} disabled={busy} onChange={event => { if (busy) return; committed.current = false; const next = { ...choice, version: event.target.value }; setChoice(next); onPreview?.(next.id === saved.id && next.version === saved.version ? null : { componentId: next.id, version: next.version }); setError(""); }} className="version-tools-version-select focus-ring rounded border px-3 py-2" style={controlStyle}>
      {available.map(version => <option key={version} value={version}>{version}</option>)}
    </select>
    {changed && <button type="button" title={tr(L("Confirm", "Подтвердить", "אישור"))} disabled={busy} aria-busy={saving} onClick={() => void confirm()} className="version-confirm-button focus-ring inline-flex items-center gap-2 rounded border px-3 py-2" style={controlStyle}>
      {saving ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true"/> : <Check size={16} aria-hidden="true"/>}
      <span className="version-tools-label">{tr(L("Confirm", "Подтвердить", "אישור"))}</span>
    </button>}
    {error && <VersionControlError anchor={componentSelect}>{error}</VersionControlError>}
  </>;
}
