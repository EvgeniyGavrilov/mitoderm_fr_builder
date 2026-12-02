import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { L, useOptionalLang } from '@i18n/i18n';
import { isLayer } from './document';
import { LinkAreaFields } from './LinkAreas';
import { useLayerState, type LayerController } from './useLayerState';
import { LayerOverlay } from './LayerOverlay';
const Context = createContext<LayerController | null>(null);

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
  useEffect(() => disabled ? undefined : c.open(), [c.open, disabled]);
  useEffect(() => { if (c.document.enabled) setExpanded(true); }, [c.owner, c.document.enabled]);
  const locked = disabled || c.loading || c.saving || !c.revision;
  const invalid = !isLayer(c.document);
  const error = c.error === 'conflict' ? tr(L('The layer was changed by another editor. Your edits are kept; reload to discard them.', 'Слой изменён другим редактором. Ваши правки сохранены в черновике; загрузка отменит их.', 'השכבה שונתה בעורך אחר. השינויים שלך נשמרו בטיוטה; טעינה מחדש תבטל אותם.'))
    : c.error === 'route' ? tr(L('The link layer API is unavailable. Restart the Go service with the updated code.', 'API слоя недоступен. Перезапустите Go-сервис с обновлённым кодом.', 'ממשק השכבה אינו זמין. הפעילו מחדש את שירות Go עם הקוד המעודכן.'))
    : c.error === 'load' ? tr(L('Could not load the layer. Check the server and your editor access.', 'Не удалось загрузить слой. Проверьте сервер и права редактора.', 'לא ניתן לטעון את השכבה. בדקו את השרת והרשאות העריכה.'))
    : c.error ? tr(L('Could not save the layer. Check the fields and try again.', 'Не удалось сохранить слой. Проверьте поля и повторите попытку.', 'לא ניתן לשמור את השכבה. בדקו את השדות ונסו שוב.')) : null;
  const enabledLabel = tr(L('Link areas', 'Области ссылок', 'אזורי קישור'));
  const viewport = c.viewport ?? (window.innerWidth < 768 ? 'mobile' : 'desktop');
  return <>
    <label data-editor-tools><input type="checkbox" checked={c.document.enabled} disabled={locked} aria-busy={c.loading || c.saving} onChange={event => { c.change({ ...c.document, enabled: event.target.checked }); setExpanded(true); }} /> {enabledLabel}</label>
    <button type="button" data-editor-tools aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{tr(L('Area settings', 'Настроить области', 'הגדרות אזורים'))}</button>
    {(expanded || c.error) && createPortal(<aside className="link-areas-panel" data-editor-tools aria-label={`${enabledLabel}: ${c.owner}`} dir={language?.dir ?? 'ltr'} onKeyDown={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
      <header><strong>{enabledLabel} · {c.owner}</strong><button type="button" aria-label={tr(L('Close area settings', 'Закрыть настройки областей', 'סגירת הגדרות אזורים'))} onClick={() => setExpanded(false)}>×</button></header>
      <p>{tr(L('Applies to every placement of this component version.', 'Для всех размещений этой версии компонента.', 'חל על כל המופעים של גרסת רכיב זו.'))}</p>
      {c.loading && <p role="status">{tr(L('Loading areas…', 'Загрузка областей…', 'טוען אזורים…'))}</p>}
      <fieldset disabled={locked} className="link-areas-controls">
        {c.document.enabled ? <>
          <div className="link-area-viewport" role="group" aria-label={tr(L('Coordinates for', 'Координаты для', 'קואורדינטות עבור'))}>
            {(['desktop', 'mobile'] as const).map(choice => <button type="button" key={choice} aria-pressed={choice === viewport} onClick={() => c.setViewport(choice)}>{choice === 'desktop' ? tr(L('Desktop', 'Компьютер', 'מחשב')) : tr(L('Mobile', 'Телефон', 'טלפון'))}</button>)}
          </div>
          <p>{tr(L('Move and resize using the corner handles, or enter percentages. Arrow keys: 0.1%; Shift: 1%.', 'Перемещайте и меняйте размер за угловые маркеры или задавайте проценты. Стрелки: 0,1%; Shift: 1%.', 'הזיזו ושנו גודל באמצעות ידיות הפינה או הזינו אחוזים. חצים: 0.1%; Shift: 1%.'))}</p>
          <LinkAreaFields value={c.document} onChange={c.change} viewport={viewport} />
        </> : <p>{tr(L('Layer disabled. Saved areas are retained.', 'Слой выключен. Сохранённые области остаются.', 'השכבה כבויה. האזורים השמורים נשמרים.'))}</p>}
      </fieldset>
      {invalid && <p role="alert">{tr(L('Enter a valid link for each area and coordinates from 0 to 100; sizes must be greater than 0.', 'Укажите корректную ссылку каждой области и координаты от 0 до 100; размеры должны быть больше 0.', 'הזינו קישור תקין לכל אזור וקואורדינטות בין 0 ל־100; הגודל חייב להיות גדול מאפס.'))}</p>}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button type="button" disabled={locked || !c.dirty || invalid || c.error === 'conflict'} onClick={() => void c.save()}>{c.saving ? tr(L('Saving…', 'Сохранение…', 'שומר…')) : tr(L('Save areas', 'Сохранить области', 'שמירת אזורים'))}</button>
        <button type="button" disabled={c.loading || c.saving || disabled} onClick={() => void c.load()}>{tr(L('Load saved and discard edits', 'Загрузить сохранённое и отменить правки', 'טעינת השמור וביטול השינויים'))}</button>
      </footer>
      {c.notice && <p role="status">{tr(L('Areas saved', 'Области сохранены', 'האזורים נשמרו'))}</p>}
      {c.dirty && !c.error && <p role="status">{tr(L('Unsaved changes', 'Есть несохранённые изменения', 'יש שינויים שלא נשמרו'))}</p>}
    </aside>, document.body)}
  </>;
}
