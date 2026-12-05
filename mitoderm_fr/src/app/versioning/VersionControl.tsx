import { DragHandle } from '../editor-tools/DragHandle';
import { usePanelDrag } from '../editor-tools/usePanelDrag';
import { SceneGenerationButton } from '../scene-animation/SceneGenerationButton';
import { LinkAreasPanel } from './link-areas/ComponentLinkAreas';
import { PlacementPicker } from "./PlacementPicker";
import type { PlacementPreview } from "./ComponentPlacement";
import { placementScope, useComponentPlacement } from "./ComponentPlacement";
import { placementSelection } from "./placementSelection";
import { getVersionOverrides } from "./versions";
import { ComponentDelete } from "./ComponentDelete";
import { PagePlacementActions } from './PagePlacementActions';
import { ComponentNameEditor } from "./ComponentNameEditor";
import { editorFetch } from "@app/auth/api";
import { Bot, Check, LoaderCircle, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { L, useLang } from "@i18n/i18n";
import { acceptSavedVersion, getDefaultVersion, selectVersion, setComponentVersion, useVersionSnapshot } from "./versions";

// Читаем только метаданные: импорт реестра реализаций здесь создал бы цикл.
const componentIdentities = import.meta.glob<{ id: string }>("../components/*/identity.json", { eager: true, import: "default" });

export function VersionControl({ componentId, versions, onClose, onPreview }: { componentId: string; versions: readonly string[]; onClose?: () => void; onPreview?: (choice: PlacementPreview | null) => void }) {
  const id = useId();
  const { tr } = useLang();
  const snapshot = useVersionSnapshot();
  const placement = useComponentPlacement(componentId);
  const scope = placementScope(componentId, placement);
  const fallback = selectVersion(componentId, Object.fromEntries(versions.map(version => [version, version])), snapshot).version;
  const selected = placementSelection(fallback, versions, getVersionOverrides()[scope] ?? placement?.version);
  const savedVersion = placement?.version ?? getDefaultVersion(componentId, snapshot);
  const differsFromDefault = selected !== savedVersion;
  const [placementPreview, setPlacementPreview] = useState<PlacementPreview | null>(null);
  const previewPlacement = useCallback((choice: PlacementPreview | null) => {
    setPlacementPreview(choice);
    onPreview?.(choice);
  }, [onPreview]);
  // The source of a new version is the visible preview; its owner stays the saved block.
  const agentVersion = placementPreview?.version ?? selected;
  const replacementPending = placementPreview !== null && placementPreview.componentId !== componentId;
  const [saving, setSaving] = useState(false);
  const [saveAccepted, setSaveAccepted] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const requestPending = useRef(false);
  const [keepConfirmation, setKeepConfirmation] = useState(differsFromDefault);
  const [confirmationExiting, setConfirmationExiting] = useState(false);

  useEffect(() => {
    if (differsFromDefault || saving) {
      setKeepConfirmation(true);
      setConfirmationExiting(false);
      return;
    }
    if (!keepConfirmation) return;
    // Let a fast local save remain visible, then fade out before unmounting.
    const fadeTimer = window.setTimeout(() => setConfirmationExiting(true), 800);
    const hideTimer = window.setTimeout(() => {
      setKeepConfirmation(false);
      setConfirmationExiting(false);
      setSaveAccepted(false);
    }, 1050);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [differsFromDefault, saving, keepConfirmation]);

  const confirmVersion = async () => {
    if (requestPending.current || saveAccepted || !differsFromDefault) return;
    requestPending.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const response = await editorFetch("/ui-builder/component-version", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ component: componentId, version: selected }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const saved: unknown = await response.json();
      if (!saved || typeof saved !== "object" ||
        !("component" in saved) || saved.component !== componentId ||
        !("version" in saved) || saved.version !== selected) {
        throw new Error("Unexpected saved version");
      }
      setSaveAccepted(true);
      acceptSavedVersion(componentId, selected);
    } catch {
      setSaveError(true);
    } finally {
      requestPending.current = false;
      setSaving(false);
    }
  };

  const rowRef = useRef<HTMLDivElement | null>(null);
  const { offset, handleProps } = usePanelDrag(rowRef, '.version-control-overlay');

  return (
    <div
      ref={rowRef}
      className="version-tools-row"
      data-component-id={componentId}
      style={{ color: "var(--mito-text-mid)", transform: `translate(${offset.x}px, ${offset.y}px)` }}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerLeave={(event) => {
        const active = document.activeElement;
        if (active instanceof HTMLElement && !active.matches("input, textarea") && event.currentTarget.contains(active)) {
          active.blur();
        }
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <DragHandle {...handleProps} label={tr(L("Move panel", "Переместить панель", "הזזת הלוח"))}
        hint={tr(L("Drag this handle or use arrow keys (Shift: larger step)", "Потяните за ручку или используйте стрелки (Shift: крупный шаг)", "גררו בידית או השתמשו בחצים (Shift: צעד גדול)"))} />
      {!placement && <label htmlFor={id} style={{ cursor: "inherit" }}>{tr(L("Component version", "Версия компонента", "גרסת רכיב"))}: {componentId}</label>}
      {Object.values(componentIdentities).some(identity => identity.id === componentId) &&
        <ComponentNameEditor key={componentId} componentId={componentId}
          versions={JSON.parse(snapshot).defaults}
          onRenamed={() => { onClose?.(); window.location.reload(); }} />}
      {Object.values(componentIdentities).some(identity => identity.id === componentId) &&
        <ComponentDelete key={componentId + "-delete"} componentId={componentId} onDeleted={() => { onClose?.(); window.location.reload(); }} />}
      {placement ? <PlacementPicker componentId={componentId} versions={versions} placement={placement} currentVersion={selected} onPreview={previewPlacement}
        onSaved={() => { setComponentVersion(scope, null); onClose?.(); }} /> : <>
      <select
        id={id}
        value={selected}
        disabled={saving}
        onChange={(event) => {
          setSaveError(false);
          setSaveAccepted(false);
          setComponentVersion(scope, event.target.value || null);
        }}
        className="focus-ring rounded border px-3 py-2"
        style={{ backgroundColor: "var(--mito-black)", color: "var(--mito-gold)", borderColor: "var(--mito-hairline-cream)" }}
      >
        <option value="">{tr(L("Default", "По умолчанию", "ברירת מחדל"))}</option>
        {versions.map((version) => <option key={version} value={version}>{version}</option>)}
      </select>
      {(differsFromDefault || saving || keepConfirmation || saveError) && <div className="version-tools-feedback">
      {(differsFromDefault || saving || keepConfirmation) && <button
        type="button"
        className={`version-confirm-button focus-ring inline-flex items-center rounded border px-3 py-2 ${saving || saveAccepted ? "version-confirm-button--loading" : ""} ${confirmationExiting && !differsFromDefault && !saving ? "version-confirm-button--exiting" : ""}`}
        style={{ color: "var(--mito-gold)", borderColor: "var(--mito-hairline-cream)", backgroundColor: "var(--mito-black)" }}
        disabled={saving || saveAccepted || !differsFromDefault}
        aria-busy={saving || saveAccepted}
        aria-label={`${tr(L("Confirm version", "Подтвердить версию", "אישור גרסה"))}: ${componentId}`}
        onClick={confirmVersion}
      >
        <Check size={16} className="version-confirm-check" aria-hidden="true" />
        <span>{tr(L("Confirm", "Подтвердить", "אישור"))}</span>
        <span className="version-confirm-loader" aria-hidden="true">
          <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" />
        </span>
      </button>}
      {saveError && <span role="alert" className="text-sm">
        {tr(L("Could not save the version. Try again.", "Не удалось сохранить версию. Повторите попытку.", "לא ניתן לשמור את הגרסה. נסו שוב."))}
      </span>}
      </div>}
      </>}
      {placement && <PagePlacementActions placement={placement} />}
      <LinkAreasPanel disabled={replacementPending} />
      <SceneGenerationButton key={`${componentId}/${agentVersion}`} componentId={componentId} version={agentVersion} disabled={replacementPending} owner={placement ? { sourceFile: placement.sourceFile, blockKey: placement.blockKey, expectedVersion: placement.version ?? '' } : undefined} />
      <button type="button" aria-label={`${tr(L("Ask Codex", "Спросить Codex", "שאל את Codex"))}: ${componentId}`} disabled={replacementPending} title={replacementPending ? tr(L("Confirm the component replacement first", "Сначала подтвердите замену компонента", "יש לאשר קודם את החלפת הרכיב")) : undefined} onClick={() => window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { componentId, version: agentVersion, ...(placement ? { owner: { sourceFile: placement.sourceFile, blockKey: placement.blockKey, expectedVersion: placement.version ?? "" } } : {}) } }))}><Bot size={18} /></button>
      {onClose && <button type="button" className="focus-ring version-control-close"
        aria-label={`${tr(L("Close version selection", "Закрыть выбор версии", "סגירת בחירת גרסה"))}: ${componentId}`}
        onClick={onClose}><X size={18} aria-hidden="true" /></button>}
    </div>
  );
}
