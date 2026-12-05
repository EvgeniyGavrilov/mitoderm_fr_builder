import { Link2, X } from 'lucide-react';
import { useLang } from '@i18n/i18n';
import { L } from '@i18n/localized';
import type { AnchorTarget } from '@app/scene-animation/anchors/targets';
import { SCENE_PROVIDER_SELECTOR, useSceneMetadataState } from '@components/SceneNavMenu/v2/sceneMetadata';
import type { TrackingItem } from './api';

export type SceneScope = 'item' | 'menu';
export function isSceneTarget(target: AnchorTarget) {
  return target.element.matches(SCENE_PROVIDER_SELECTOR);
}

export function SceneSelectorFields({ item, menuSceneSelector, busy, onChoose, onClear }: {
  item: TrackingItem; menuSceneSelector?: string; busy: boolean;
  onChoose(scope: SceneScope): void; onClear(scope: SceneScope): void;
}) {
  const { tr } = useLang();
  const effective = item.sceneSelector === undefined ? menuSceneSelector : item.sceneSelector;
  const metadata = useSceneMetadataState(effective);
  const name = item.name || item.id;
  const status = metadata.status === 'ready' ? tr(L('Scene ready', 'Сцена готова', 'הסצנה מוכנה'))
    : metadata.status === 'pending' ? tr(L('Scene is initializing', 'Сцена инициализируется', 'הסצנה מאותחלת'))
      : metadata.status === 'missing' ? tr(L('Scene not found', 'Сцена не найдена', 'הסצנה לא נמצאה'))
        : metadata.status === 'ambiguous' ? tr(L('Scene selector is ambiguous', 'Селектор сцены неоднозначен', 'בורר הסצנה אינו חד משמעי'))
          : metadata.status === 'not-scene' ? tr(L('The selected component is not a scene', 'Выбранный компонент не является сценой', 'הרכיב שנבחר אינו סצנה'))
            : metadata.status === 'invalid' ? tr(L('Invalid scene selector', 'Некорректный селектор сцены', 'בורר סצנה לא תקין'))
              : tr(L('No scene wait is required', 'Ожидание сцены не требуется', 'לא נדרשת המתנה לסצנה'));
  return <div className="scene-nav-item-editor-assignment scene-nav-scene-editor">
    <span>{tr(L('Scene readiness', 'Готовность сцены', 'מוכנות הסצנה'))}</span>
    <code>{effective || tr(L('Not assigned', 'Не назначена', 'לא משויכת'))}</code>
    <small className="scene-nav-scene-editor__status" data-state={metadata.status} role="status">{status}</small>
    <small>{item.sceneSelector !== undefined
      ? tr(L('This button has its own scene', 'У кнопки собственная сцена', 'לכפתור סצנה משלו'))
      : menuSceneSelector
        ? tr(L('The button uses the menu default scene', 'Кнопка использует общую сцену меню', 'הכפתור משתמש בסצנת ברירת המחדל של התפריט'))
        : tr(L('This button does not wait for a scene', 'Кнопка не ожидает сцену', 'הכפתור אינו ממתין לסצנה'))}</small>
    <div className="scene-nav-scene-editor__actions">
      <button type="button" disabled={busy} aria-label={`${tr(L('Choose button scene', 'Выбрать сцену кнопки', 'בחירת סצנת הכפתור'))}: ${name}`} onClick={() => onChoose('item')}>
        <Link2 size={14} aria-hidden="true" />{tr(L('Button scene', 'Сцена кнопки', 'סצנת הכפתור'))}</button>
      {item.sceneSelector !== undefined && <button type="button" disabled={busy} aria-label={`${tr(L('Clear button scene', 'Сбросить сцену кнопки', 'ניקוי סצנת הכפתור'))}: ${name}`} onClick={() => onClear('item')}>
        <X size={14} aria-hidden="true" />{tr(L('Use menu default', 'Использовать общую', 'ברירת המחדל של התפריט'))}</button>}
    </div>
    <div className="scene-nav-scene-editor__default">
      <small>{tr(L('Menu default scene', 'Общая сцена меню', 'סצנת ברירת המחדל של התפריט'))}</small>
      <code>{menuSceneSelector || tr(L('Not assigned', 'Не назначена', 'לא משויכת'))}</code>
      <div className="scene-nav-scene-editor__actions">
        <button type="button" disabled={busy} aria-label={`${tr(L('Choose menu scene', 'Выбрать общую сцену', 'בחירת סצנה משותפת'))}: ${name}`} onClick={() => onChoose('menu')}>
          <Link2 size={14} aria-hidden="true" />{tr(L('Menu default', 'Общая сцена', 'סצנה משותפת'))}</button>
        {menuSceneSelector && <button type="button" disabled={busy} aria-label={`${tr(L('Clear menu scene', 'Очистить общую сцену', 'ניקוי הסצנה המשותפת'))}: ${name}`} onClick={() => onClear('menu')}>
          <X size={14} aria-hidden="true" />{tr(L('Clear default', 'Очистить общую', 'ניקוי המשותפת'))}</button>}
      </div>
    </div>
  </div>;
}
