import { DragHandle } from '../editor-tools/DragHandle';
import { usePanelDrag } from '../editor-tools/usePanelDrag';
import { SceneGenerationButton } from '../scene-animation/SceneGenerationButton';
import { LinkAreasPanel } from './link-areas/ComponentLinkAreas';
import { PlacementPicker } from "./PlacementPicker";
import { VersionControlError } from './VersionControlError';
import type { PlacementPreview } from "./ComponentPlacement";
import { placementScope, useComponentPlacement } from "./ComponentPlacement";
import { placementSelection } from "./placementSelection";
import { getVersionOverrides } from "./versions";
import { ComponentDelete } from "./ComponentDelete";
import { PagePlacementActions } from './PagePlacementActions';
import { ComponentNameEditor } from "./ComponentNameEditor";
import { editorFetch } from "@app/auth/api";
import { Bot, Check, CircleHelp, LoaderCircle, Maximize2, Minimize2, X } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { L, useLang } from "@i18n/i18n";
import { acceptSavedVersion, getDefaultVersion, selectVersion, setComponentVersion, useVersionSnapshot } from "./versions";
import { createPortal } from 'react-dom';
import { toolbarContentWidths, componentToolbarLayout, createToolbarSizeCache, insetToolbarBounds, isRightEdgeColumns, packedToolbarHeight, pinnedColumnLayout, shouldCompactSelector, snakeCells, toolbarItemWidth } from './toolbarLayout';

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
  const [expanded, setExpanded] = useState(true);
  const [helpEnabled, setHelpEnabled] = useState(true);
  const [help, setHelp] = useState<{ element: HTMLElement; text: string; left: number; top: number } | null>(null);
  const helpId = `${id}-help`;
  const showHelp = (target: EventTarget | null) => {
    const element = target instanceof Element ? target.closest<HTMLElement>('button[data-help-title]') : null;
    if (!element || !rowRef.current?.contains(element)) { setHelp(null); return; }
    const label = element.dataset.helpTitle ?? '';
    const descriptions = [
      [tr(L('Disable tooltips', 'Отключить подсказки', 'כיבוי הסברים')), tr(L('Hide the question marks and their descriptions. Click again to show them.', 'Скрыть значки вопросов и их описания. Повторное нажатие вернёт подсказки.', 'הסתרת סימני השאלה וההסברים. לחיצה נוספת תציג אותם שוב.'))],
      [tr(L('Enable tooltips', 'Включить подсказки', 'הפעלת הסברים')), tr(L('Show question marks and descriptions for the panel controls.', 'Показать значки вопросов и описания инструментов панели.', 'הצגת סימני שאלה והסברים לכלי הלוח.'))],
      [tr(L('Collapse panel', 'Свернуть панель', 'צמצום הלוח')), tr(L('Hide the controls, keeping the move handle visible.', 'Свернуть инструменты, оставив ручку перемещения.', 'צמצום הכלים והשארת ידית ההזזה גלויה.'))],
      [tr(L('Expand panel', 'Развернуть панель', 'הרחבת הלוח')), tr(L('Show the version and component controls.', 'Показать инструменты компонента и выбора версии.', 'הצגת כלי הרכיב ובחירת הגרסה.'))],
      ['Переименовать компонент', 'Изменить техническое имя компонента во всех его размещениях.'],
      ['Удалить компонент везде', 'Удалить выбранный в списке компонент, все его версии и размещения после подтверждения удаления.'],
      [tr(L('Remove from page', 'Удалить со страницы', 'הסרה מהדף')), tr(L('Remove this block from the current page after confirmation; the component remains available.', 'Удалить блок только с этой страницы после подтверждения; сам компонент сохранится.', 'הסרת הבלוק מהדף הזה לאחר אישור; הרכיב יישאר זמין.'))],
      [tr(L('Hide on page', 'Скрыть на странице', 'הסתרה בדף')), tr(L('Hide this block on the current page without deleting it.', 'Скрыть блок на текущей странице, не удаляя его.', 'הסתרת הבלוק בדף הנוכחי ללא מחיקתו.'))],
      [tr(L('Show on page', 'Показать на странице', 'הצגה בדף')), tr(L('Show this previously hidden block on the current page.', 'Снова показать скрытый блок на текущей странице.', 'הצגה מחדש של הבלוק שהוסתר בדף הנוכחי.'))],
      [tr(L('Area settings', 'Настроить области', 'הגדרות אזורים')), tr(L('Create and edit clickable link areas for this component version.', 'Создать и настроить кликабельные области ссылок этой версии компонента.', 'יצירה ועריכה של אזורי קישור לגרסה זו של הרכיב.'))],
      ['Создать 3D-сцену', 'Открыть запрос к агенту для создания 3D-сцены в выбранной версии компонента.'],
      [tr(L('Ask Codex', 'Спросить Codex', 'שאל את Codex')), tr(L('Open a request to Codex for the selected component version.', 'Открыть запрос к Codex для выбранной версии компонента.', 'פתיחת בקשה ל-Codex עבור גרסת הרכיב שנבחרה.'))],
      [tr(L('Confirm version', 'Подтвердить версию', 'אישור גרסה')), tr(L('Save the selected version.', 'Сохранить выбранную версию.', 'שמירת הגרסה שנבחרה.'))],
      [tr(L('Confirm', 'Подтвердить', 'אישור')), tr(L('Save the selected component and version for this page.', 'Сохранить выбранные компонент и версию для этой страницы.', 'שמירת הרכיב והגרסה שנבחרו לדף זה.'))],
      [tr(L('Close version selection', 'Закрыть выбор версии', 'סגירת בחירת גרסה')), tr(L('Close the component selection panel.', 'Закрыть панель выбора компонента.', 'סגירת חלונית בחירת הרכיב.'))],
    ];
    const rect = element.getBoundingClientRect();
    setHelp({ element, text: descriptions.find(([name]) => name === label)?.[1] ?? label,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 280)), top: rect.bottom + 8 > window.innerHeight - 80 ? Math.max(8, rect.top - 85) : rect.bottom + 8 });
  };
  useEffect(() => {
    if (!help) return;
    const previous = help.element.getAttribute('aria-describedby');
    help.element.setAttribute('aria-describedby', [previous, helpId].filter(Boolean).join(' '));
    return () => { if (previous === null) help.element.removeAttribute('aria-describedby'); else help.element.setAttribute('aria-describedby', previous); };
  }, [help, helpId]);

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
  const versionSelectRef = useRef<HTMLSelectElement>(null);
  const sizeCache = useRef(createToolbarSizeCache());
  const positioned = useRef(new Set<HTMLElement>());
  useEffect(() => () => { positioned.current.forEach(element => { element.style.removeProperty('grid-row'); element.style.removeProperty('grid-column'); }); positioned.current.clear(); }, []);
  const columnsActive = useRef(false);
  const [layout, setLayout] = useState<{ width: number; fullWidth: number; compactWidth: number; maxHeight: number; upwards: boolean; columns: boolean; height?: number; rows?: number; anchoredRight: boolean; nearRight: boolean; compactSelector: boolean; snake: boolean; snakeCols: number } | null>(null);
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const transferTitles = () => row.querySelectorAll<HTMLElement>('button[title]').forEach(element => {
      element.dataset.helpTitle = element.title;
      element.removeAttribute('title');
    });
    transferTitles();
    const observer = new MutationObserver(transferTitles);
    observer.observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
    return () => observer.disconnect();
  }, []);
  const overHelpBadge = (target: EventTarget | null, x: number, y: number) => {
    const element = target instanceof Element ? target.closest<HTMLElement>('button[data-help-title]') : null;
    if (!helpEnabled || !element || !rowRef.current?.contains(element)) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    return x >= rect.right - 6 && x <= rect.right + 2 && y >= rect.top - 2 && y <= rect.top + 6;
  };
  const { offset, handleProps } = usePanelDrag(rowRef, '.version-control-overlay', '.editor-drag-handle', 16);
  useLayoutEffect(() => {
    const row = rowRef.current;
    const anchor = row?.closest<HTMLElement>('.version-tools-anchor');
    const component = row?.closest<HTMLElement>('.version-control-overlay');
    const handle = row?.querySelector<HTMLElement>('.editor-drag-handle');
    if (!row || !anchor || !handle || !component) return;
    const measure = () => {
      const rect = handle.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const bounds = insetToolbarBounds(component.getBoundingClientRect(), rect.width, rect.height, 16);
      if (!bounds.width || !bounds.height) return;
      const sizes: Array<{ width: number; height: number; kind: 'component' | 'version' | 'other' }> = [];
      const elements: HTMLElement[] = [];
      const collect = (parent: Element) => Array.from(parent.children).forEach(element => {
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.position === 'absolute') return;
        if (style.display === 'contents') { collect(element); return; }
        const item = element.getBoundingClientRect();
        if (item.width > 0 && item.height > 0) {
          const kind = element.classList.contains('version-tools-component-select') ? 'component' : element.classList.contains('version-tools-version-select') ? 'version' : 'other';
          const stable = sizeCache.current.read(element, { width: toolbarItemWidth(kind, item.width, Number.POSITIVE_INFINITY), height: item.height });
          sizes.push({ width: Math.min(stable.width, bounds.width), height: stable.height, kind });
          elements.push(element as HTMLElement);
        }
      });
      collect(row);
      const style = getComputedStyle(row);
      const number = (value: string) => Number.parseFloat(value) || 0;
      const padding = number(style.paddingLeft) + number(style.paddingRight) + number(style.borderLeftWidth) + number(style.borderRightWidth);
      const side = anchor.dataset.side === 'right' ? 'right' : 'left';
      const available = componentToolbarLayout(rect, 0, bounds, side).width;
      const nearRight = isRightEdgeColumns(bounds.right - rect.right, columnsActive.current);
      columnsActive.current = nearRight;
      const compactSelector = nearRight || shouldCompactSelector(sizes.map(item => item.width), available, number(style.columnGap), padding);
      const naturalHeight = sizes.length ? packedToolbarHeight(sizes.map(item => ({ ...item, width: toolbarItemWidth(item.kind, item.width, bounds.width, compactSelector) })), available, number(style.columnGap), padding) : row.getBoundingClientRect().height;
      const next = componentToolbarLayout(rect, naturalHeight, bounds, side);
      // Временно отключено: перенос столбцов влево у правого края.
      // const columns = sizes.length > 0 && isRightEdgeColumns(bounds.right - rect.right, columnsActive.current);
      const columns = false;
      const anchoredRight = anchor.dataset.side === 'right';
      // New grid strategy: controls remain fixed-size, with the handle in the first cell.
      const pinned = sizes.length > 0 && sizes.every(item => item.height <= 33) && nearRight;
      const grid = pinned ? pinnedColumnLayout(rect, bounds, sizes.map(item => ({ ...item, width: toolbarItemWidth(item.kind, item.width, bounds.width, true) })), number(style.columnGap), padding) : null;
      const contentWidths = sizes.length ? toolbarContentWidths(sizes, next.width, number(style.columnGap), padding) : { full: next.width, compact: next.width };
      const compactWidth = grid?.width ?? contentWidths.compact;
      const snake = sizes.length > 1 && sizes.every(item => item.height <= 33 && toolbarItemWidth(item.kind, item.width, bounds.width, compactSelector || next.upwards) <= 33);
      const snakeCols = Math.max(1, Math.floor((compactWidth - padding + number(style.columnGap)) / (32 + number(style.columnGap))));
      const cells = snake ? snakeCells(elements.length, grid?.rows ?? snakeCols, grid ? 'column' : 'row', !grid && next.upwards) : [];
      positioned.current.forEach(element => { if (!snake || !elements.includes(element)) { element.style.removeProperty('grid-row'); element.style.removeProperty('grid-column'); positioned.current.delete(element); } });
      cells.forEach(([r, c], index) => { const element = elements[index]; element.style.gridRow = String(r); element.style.gridColumn = String(c); positioned.current.add(element); });
      const updated: NonNullable<typeof layout> = grid ? { width: grid.width, fullWidth: contentWidths.full, compactWidth, maxHeight: grid.height, height: grid.height, rows: grid.rows, upwards: false, columns: true, anchoredRight, nearRight, compactSelector, snake, snakeCols } : { ...next, fullWidth: contentWidths.full, compactWidth, columns, anchoredRight, nearRight, compactSelector, snake, snakeCols };
      setLayout(current => current?.width === updated.width && current.fullWidth === updated.fullWidth && current.compactWidth === updated.compactWidth && current.maxHeight === updated.maxHeight && current.upwards === updated.upwards && current.columns === updated.columns && current.height === updated.height && current.rows === updated.rows && current.anchoredRight === updated.anchoredRight && current.nearRight === updated.nearRight && current.compactSelector === updated.compactSelector && current.snake === updated.snake && current.snakeCols === updated.snakeCols ? current : updated);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(row);
    const mutation = new MutationObserver(() => { sizeCache.current.reset(); measure(); });
    mutation.observe(row, { childList: true, subtree: true });
    // The overlay centers its zero-sized anchor after the first measurement.
    // Moving it does not resize the row, so ResizeObserver alone misses this change.
    const anchorMovement = new MutationObserver(measure);
    anchorMovement.observe(anchor, { attributes: true, attributeFilter: ['style'] });
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { mutation.disconnect(); anchorMovement.disconnect(); observer?.disconnect(); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [offset.x, offset.y, expanded]);

  return (<>
    <div
      ref={rowRef}
      className="version-tools-row"
      data-layout-pending={!layout || undefined}
      data-component-id={componentId}
      data-help-enabled={helpEnabled}
      data-grow-up={layout?.upwards || undefined}
      data-grow-columns={layout?.columns || undefined}
      data-near-right={layout?.nearRight || undefined}
      data-compact-selector={layout?.compactSelector || undefined}
      data-snake={layout?.snake || undefined}
      data-anchor-right={layout?.anchoredRight || undefined}
      style={{ color: "var(--mito-text-mid)", transform: `translate(${offset.x}px, ${offset.y}px)`, ...(layout ? { '--version-tools-width': `${layout.fullWidth}px`, '--version-tools-compact-width': `${layout.compactWidth}px`, '--version-tools-available-width': `${layout.width}px`, '--version-tools-max-height': `${layout.maxHeight}px`, '--version-tools-snake-cols': layout.snakeCols, ...(layout.height ? { '--version-tools-column-height': `${layout.height}px`, '--version-tools-grid-rows': layout.rows } : {}) } : {}) } as CSSProperties}
      onClickCapture={(event) => { if (overHelpBadge(event.target, event.clientX, event.clientY)) { event.preventDefault(); event.stopPropagation(); } }}
      onPointerDownCapture={(event) => { if (overHelpBadge(event.target, event.clientX, event.clientY)) { event.preventDefault(); event.stopPropagation(); } }}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerMove={(event) => { if (overHelpBadge(event.target, event.clientX, event.clientY)) showHelp(event.target); else setHelp(null); }}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setHelp(null); }}
      onScroll={() => setHelp(null)}
      onPointerLeave={(event) => {
        setHelp(null);
        const active = document.activeElement;
        if (active instanceof HTMLElement && !active.matches("input, textarea, .editor-drag-handle") && event.currentTarget.contains(active)) {
          active.blur();
        }
      }}
      onKeyDown={(event) => { if (event.key === 'Escape') setHelp(null); if (event.key === 'F1' && helpEnabled) { event.preventDefault(); showHelp(event.target); } event.stopPropagation(); }}
    >
      <DragHandle {...handleProps} label={tr(L("Move panel", "Переместить панель", "הזזת הלוח"))}
        hint={tr(L("Drag this handle or use arrow keys (Shift: larger step)", "Потяните за ручку или используйте стрелки (Shift: крупный шаг)", "גררו בידית או השתמשו בחצים (Shift: צעד גדול)"))} />
      <button type="button" className="version-tools-toggle focus-ring" aria-expanded={expanded}
        aria-label={expanded ? tr(L('Collapse panel', 'Свернуть панель', 'צמצום הלוח')) : tr(L('Expand panel', 'Развернуть панель', 'הרחבת הלוח'))}
        title={expanded ? tr(L('Collapse panel', 'Свернуть панель', 'צמצום הלוח')) : tr(L('Expand panel', 'Развернуть панель', 'הרחבת הלוח'))}
        onClick={() => setExpanded(value => !value)}>{expanded ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}</button>
      <div className="version-tools-content" hidden={!expanded}>
      <button type="button" className="version-tools-help-toggle focus-ring" aria-pressed={helpEnabled}
        aria-label={helpEnabled ? tr(L('Disable tooltips', 'Отключить подсказки', 'כיבוי הסברים')) : tr(L('Enable tooltips', 'Включить подсказки', 'הפעלת הסברים'))}
        data-help-title={helpEnabled ? tr(L('Disable tooltips', 'Отключить подсказки', 'כיבוי הסברים')) : tr(L('Enable tooltips', 'Включить подсказки', 'הפעלת הסברים'))}
        onClick={() => { setHelpEnabled(value => !value); setHelp(null); }}><CircleHelp size={18} aria-hidden="true" />{!helpEnabled && <span className="version-tools-help-slash" aria-hidden="true" />}</button>
      {!placement && <label htmlFor={id} className="version-tools-label">{tr(L("Component version", "Версия компонента", "גרסת רכיב"))}: {componentId}</label>}
      {Object.values(componentIdentities).some(identity => identity.id === componentId) &&
        <ComponentNameEditor key={componentId} componentId={componentId}
          versions={JSON.parse(snapshot).defaults}
          onRenamed={() => { onClose?.(); window.location.reload(); }} />}
      {!placement && Object.values(componentIdentities).some(identity => identity.id === componentId) &&
        <ComponentDelete key={componentId + "-delete"} componentId={componentId} onDeleted={() => { onClose?.(); window.location.reload(); }} />}
      {placement ? <PlacementPicker componentId={componentId} versions={versions} placement={placement} currentVersion={selected} onPreview={previewPlacement}
        onPlacedDeleted={() => { onClose?.(); window.location.reload(); }}
        onSaved={() => { setComponentVersion(scope, null); onClose?.(); }} /> : <>
      <select
        ref={versionSelectRef}
        id={id}
        title={tr(L("Component version", "Версия компонента", "גרסת רכיב"))}
        value={selected}
        disabled={saving}
        onChange={(event) => {
          setSaveError(false);
          setSaveAccepted(false);
          setComponentVersion(scope, event.target.value || null);
        }}
        className="version-tools-version-select focus-ring rounded border px-3 py-2"
        style={{ backgroundColor: "var(--mito-black)", color: "var(--mito-gold)", borderColor: "var(--mito-hairline-cream)" }}
      >
        <option value="">{tr(L("Default", "По умолчанию", "ברירת מחדל"))}</option>
        {versions.map((version) => <option key={version} value={version}>{version}</option>)}
      </select>
      {(differsFromDefault || saving || keepConfirmation) && <div className="version-tools-feedback">
      {(differsFromDefault || saving || keepConfirmation) && <button
        type="button"
        className={`version-confirm-button focus-ring inline-flex items-center rounded border px-3 py-2 ${saving || saveAccepted ? "version-confirm-button--loading" : ""} ${confirmationExiting && !differsFromDefault && !saving ? "version-confirm-button--exiting" : ""}`}
        style={{ color: "var(--mito-gold)", borderColor: "var(--mito-hairline-cream)", backgroundColor: "var(--mito-black)" }}
        disabled={saving || saveAccepted || !differsFromDefault}
        aria-busy={saving || saveAccepted}
        aria-label={`${tr(L("Confirm version", "Подтвердить версию", "אישור גרסה"))}: ${componentId}`}
        title={tr(L("Confirm version", "Подтвердить версию", "אישור גרסה"))}
        onClick={confirmVersion}
      >
        <Check size={16} className="version-confirm-check" aria-hidden="true" />
        <span className="version-tools-label">{tr(L("Confirm", "Подтвердить", "אישור"))}</span>
        <span className="version-confirm-loader" aria-hidden="true">
          <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" />
        </span>
      </button>}
      </div>}
      {saveError && <VersionControlError anchor={versionSelectRef}>
        {tr(L("Could not save the version. Try again.", "Не удалось сохранить версию. Повторите попытку.", "לא ניתן לשמור את הגרסה. נסו שוב."))}
      </VersionControlError>}
      </>}
      {placement && <PagePlacementActions placement={placement} disabled={replacementPending} />}
      <LinkAreasPanel disabled={replacementPending} />
      <SceneGenerationButton key={`${componentId}/${agentVersion}`} componentId={componentId} version={agentVersion} disabled={replacementPending} owner={placement ? { sourceFile: placement.sourceFile, blockKey: placement.blockKey, expectedVersion: placement.version ?? '' } : undefined} />
      <button type="button" aria-label={`${tr(L("Ask Codex", "Спросить Codex", "שאל את Codex"))}: ${componentId}`} disabled={replacementPending} title={replacementPending ? tr(L("Confirm the component replacement first", "Сначала подтвердите замену компонента", "יש לאשר קודם את החלפת הרכיב")) : tr(L("Ask Codex", "Спросить Codex", "שאל את Codex"))} onClick={() => window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { componentId, version: agentVersion, ...(placement ? { owner: { sourceFile: placement.sourceFile, blockKey: placement.blockKey, expectedVersion: placement.version ?? "" } } : {}) } }))}><Bot size={18} /></button>
      {onClose && <button type="button" className="focus-ring version-control-close"
        aria-label={`${tr(L("Close version selection", "Закрыть выбор версии", "סגירת בחירת גרסה"))}: ${componentId}`}
        title={tr(L("Close version selection", "Закрыть выбор версии", "סגירת בחירת גרסה"))}
        onClick={onClose}><X size={18} aria-hidden="true" /></button>}
      </div>
    </div>
    {help && createPortal(<div id={helpId} role="tooltip" className="version-tools-tooltip" data-editor-tools style={{ left: help.left, top: help.top }}>{help.text}</div>, document.body)}
  </>);
}
