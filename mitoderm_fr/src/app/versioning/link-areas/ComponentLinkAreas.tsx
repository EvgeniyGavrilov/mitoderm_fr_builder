import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MousePointer2 } from 'lucide-react';
import { L, useOptionalLang } from '@i18n/i18n';
import { isLayer } from './document';
import { LinkAreaFields } from './LinkAreas';
import { useLayerState, type LayerController } from './useLayerState';
import { LayerOverlay } from './LayerOverlay';
import { LinkAreasDialog } from './LinkAreasDialog';
const Context = createContext<LayerController | null>(null);
export const useComponentLinkAreas = () => useContext(Context);

export function ComponentLinkAreas({ componentId, version, children }: { componentId: string; version: string; children: ReactNode }) {
  const controller = useLayerState(componentId, version);
  return <Context.Provider value={controller}><LayerOverlay controller={controller}>{children}</LayerOverlay></Context.Provider>;
}
/** Only mounted inside the authorized version toolbar. */
export function LinkAreasPanel({ disabled = false }: { disabled?: boolean }) {
  const controller = useContext(Context);
  return controller ? <Panel controller={controller} disabled={disabled} /> : null;
}
function Panel({ controller: c, disabled }: { controller: LayerController; disabled: boolean }) {
  const language = useOptionalLang(), tr = language?.tr ?? (value => value.ru);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => !expanded || disabled ? undefined : c.open(), [c.open, disabled, expanded]);
  const locked = disabled || c.saving || c.error === 'source';
  const invalid = !isLayer(c.document);
  const error = c.error === 'conflict' ? tr(L('The version JSON changed. Your draft is kept; discard changes to use the latest imported configuration.', 'JSON версии изменился. Черновик сохранён; отмените изменения, чтобы использовать актуальную конфигурацию из файла.', 'קובץ JSON של הגרסה השתנה. הטיוטה נשמרה; בטלו שינויים כדי להשתמש בתצורה העדכנית מהקובץ.'))
    : c.error === 'source' ? tr(L('Invalid link-areas.json in this component version. Fix the file before saving.', 'Некорректный link-areas.json в версии компонента. Исправьте файл перед сохранением.', 'קובץ link-areas.json בגרסת הרכיב אינו תקין. תקנו את הקובץ לפני שמירה.'))
    : c.error ? tr(L('Could not save the JSON file. Check the service and try again.', 'Не удалось записать JSON-файл. Проверьте сервис и повторите попытку.', 'לא ניתן לשמור את קובץ JSON. בדקו את השירות ונסו שוב.')) : null;
  const enabledLabel = tr(L('Link areas', 'Области ссылок', 'אזורי קישור'));
  const viewport = c.viewport ?? (window.innerWidth < 768 ? 'mobile' : 'desktop');
  return <>

    <button type="button" data-editor-tools aria-expanded={expanded} disabled={disabled} aria-label={tr(L('Area settings', 'Настроить области', 'הגדרות אזורים'))} title={tr(L('Area settings', 'Настроить области', 'הגדרות אזורים'))} onClick={() => setExpanded(value => !value)}><MousePointer2 size={18} aria-hidden="true" /></button>
    {expanded && createPortal(<LinkAreasDialog label={enabledLabel} owner={c.owner} onClose={() => setExpanded(false)}>
      <p>{tr(L('Applies to every placement of this component version.', 'Для всех размещений этой версии компонента.', 'חל על כל המופעים של גרסת רכיב זו.'))}</p>
      <fieldset disabled={locked} className="link-areas-controls">
        <label className="link-areas-enabled"><input type="checkbox" checked={c.document.enabled} onChange={event => c.change({ ...c.document, enabled: event.target.checked })} /> {tr(L('Enable link areas', 'Использовать области ссылок', 'הפעלת אזורי קישור'))}</label>
        <>
          <div className="link-area-viewport" role="group" aria-label={tr(L('Coordinates for', 'Координаты для', 'קואורדינטות עבור'))}>
            {(['desktop', 'mobile'] as const).map(choice => <button type="button" key={choice} aria-pressed={choice === viewport} disabled={Boolean(c.drawing)} onClick={() => c.setViewport(choice)}>{choice === 'desktop' ? tr(L('Desktop', 'Компьютер', 'מחשב')) : tr(L('Mobile', 'Телефон', 'טלפון'))}</button>)}
          </div>
          <p>{tr(L('Drag rectangles by their corner handles. Polygons support the same handles and draggable vertices; all coordinates can also be entered as percentages. Arrow keys: 0.1%; Shift: 1%.', 'Прямоугольники перемещайте и меняйте за угловые маркеры. У многоугольника также можно перетаскивать вершины; все координаты доступны для ввода в процентах. Стрелки: 0,1%; Shift: 1%.', 'גררו מלבנים באמצעות ידיות הפינה. במצולעים אפשר גם לגרור קודקודים; כל הקואורדינטות זמינות להזנה באחוזים. חצים: 0.1%; Shift: 1%.'))}</p>
          <LinkAreaFields value={c.document} onChange={c.change} viewport={viewport} drawing={c.drawing}
            onStartPolygon={c.startPolygon} onEditPolygon={c.editPolygon} onFinishDrawing={c.finishPolygon} onCancelDrawing={c.cancelPolygon} onUndoDrawing={c.undoPolygonPoint} />
        </>
      </fieldset>
      {invalid && !c.drawing && <p role="alert">{tr(L('Enter a valid link for each area. Use coordinates from 0 to 100, positive rectangle sizes and non-degenerate polygons with 3 to 100 points.', 'Укажите корректную ссылку каждой области. Координаты — от 0 до 100, размеры прямоугольника — больше 0, многоугольник — от 3 до 100 точек и с ненулевой площадью.', 'הזינו קישור תקין לכל אזור. קואורדינטות מ־0 עד 100, גדלי מלבן חיוביים ומצולע עם 3 עד 100 נקודות ושטח חיובי.'))}</p>}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button type="button" disabled={locked || Boolean(c.drawing) || !c.dirty || invalid || c.error === 'conflict'} onClick={() => void c.save()}>{c.saving ? tr(L('Saving…', 'Сохранение…', 'שומר…')) : tr(L('Save areas', 'Сохранить области', 'שמירת אזורים'))}</button>
        <button type="button" disabled={locked || (!c.dirty && !c.error)} onClick={c.reset}>{tr(L('Discard changes', 'Отменить изменения', 'ביטול שינויים'))}</button>
      </footer>
      {c.notice && <p role="status">{tr(L('Areas saved', 'Области сохранены', 'האזורים נשמרו'))}</p>}
      {c.dirty && !c.error && <p role="status">{tr(L('Unsaved changes', 'Есть несохранённые изменения', 'יש שינויים שלא נשמרו'))}</p>}
    </LinkAreasDialog>, document.body)}
  </>;
}
