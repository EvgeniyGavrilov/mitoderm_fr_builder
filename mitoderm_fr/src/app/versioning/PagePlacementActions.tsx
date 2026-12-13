import { useRef, useState } from 'react';
import { editorFetch } from '../auth/api';
import { L, useLang } from '@i18n/i18n';
import type { ComponentPlacement } from './ComponentPlacement';
import { usePageBlock } from './PageBlock';
import { ArrowUp, ArrowDown, Eye, EyeOff, FileMinus2 } from 'lucide-react';
import { VersionToolsPopover } from './VersionToolsPopover';
import { VersionControlError } from './VersionControlError';

/** Persisted page-slot operations; previews and global component deletion are separate. */
export function PagePlacementActions({ placement, disabled = false }: { placement: ComponentPlacement; disabled?: boolean }) {
  const page = usePageBlock(placement);
  const { tr } = useLang();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const visibilityButton = useRef<HTMLButtonElement>(null);
  if (!page) return null;
  const position = page.order?.keys.indexOf(placement.blockKey) ?? -1;

  async function move(direction: 'up' | 'down') {
    const order = page?.order;
    if (!page || !order || pending.current || disabled) return;
    const neighbour = position + (direction === 'up' ? -1 : 1);
    if (position < 0 || neighbour < 0 || neighbour >= order.keys.length) return;
    const expected = [...order.keys];
    [expected[position], expected[neighbour]] = [expected[neighbour], expected[position]];
    pending.current = true; setBusy(true); setError('');
    try {
      const response = await editorFetch('/ui-builder/components/placements/move', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ componentId: placement.componentId,
          placement: { sourceFile: placement.sourceFile, blockKey: placement.blockKey, expectedVersion: placement.version ?? '' },
          expectedHidden: page.hidden, expectedOrder: order.keys, direction }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      if (!result || result.sourceFile !== placement.sourceFile || result.blockKey !== placement.blockKey || result.componentId !== placement.componentId || result.direction !== direction ||
        !Array.isArray(result.order) || result.order.length !== expected.length || result.order.some((key: unknown, index: number) => key !== expected[index])) throw new Error('Unexpected move response');
      order.apply(result.order);
    } catch {
      setError(tr(L('Could not move this block. Reload the page and try again.', 'Не удалось переместить блок. Обновите страницу и повторите попытку.', 'לא ניתן להזיז את הבלוק. רעננו את הדף ונסו שוב.')));
    } finally { pending.current = false; setBusy(false); }
  }

  async function save(hidden?: boolean) {
    if (!page || pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try {
      const response = await editorFetch('/ui-builder/components/placements', {
        method: hidden === undefined ? 'DELETE' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ componentId: placement.componentId,
          placement: { sourceFile: placement.sourceFile, blockKey: placement.blockKey, expectedVersion: placement.version ?? '' },
          expectedHidden: page.hidden, ...(hidden === undefined ? {} : { hidden }) }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      if (!result || result.sourceFile !== placement.sourceFile || result.blockKey !== placement.blockKey || result.componentId !== placement.componentId ||
        (hidden === undefined ? result.deleted !== true : result.hidden !== hidden)) throw new Error('Unexpected placement response');
      if (hidden === undefined) page.remove(); else page.setHidden(hidden);
    } catch {
      setError(tr(L('Could not update this page. Reload it and try again.', 'Не удалось изменить страницу. Обновите её и повторите попытку.', 'לא ניתן לעדכן את הדף. רעננו ונסו שוב.')));
    } finally { pending.current = false; setBusy(false); }
  }

  return <div className="page-placement-actions" aria-busy={busy}>
    {page.order && <>
      <button type="button" className="focus-ring" disabled={busy || disabled || position <= 0}
        aria-label={tr(L('Move up', 'Переместить вверх', 'הזזה למעלה'))} title={tr(L('Move up', 'Переместить вверх', 'הזזה למעלה'))}
        onClick={() => void move('up')}><ArrowUp size={18} aria-hidden="true" /></button>
      <button type="button" className="focus-ring" disabled={busy || disabled || position < 0 || position >= page.order.keys.length - 1}
        aria-label={tr(L('Move down', 'Переместить вниз', 'הזזה למטה'))} title={tr(L('Move down', 'Переместить вниз', 'הזזה למטה'))}
        onClick={() => void move('down')}><ArrowDown size={18} aria-hidden="true" /></button>
    </>}
    <button ref={visibilityButton} type="button" className="page-placement-visibility focus-ring" disabled={busy} aria-pressed={page.hidden}
      aria-label={tr(L('Hide on page', 'Скрыть на странице', 'הסתרה בדף'))}
      title={page.hidden ? tr(L('Show on page', 'Показать на странице', 'הצגה בדף')) : tr(L('Hide on page', 'Скрыть на странице', 'הסתרה בדף'))}
      onClick={() => void save(!page.hidden)}>
      {page.hidden ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
    </button>
    <VersionToolsPopover open={confirm} onOpenChange={open => { setConfirm(open); setError(''); }} busy={busy}
      label={tr(L('Remove from page confirmation', 'Подтверждение удаления со страницы', 'אישור הסרה מהדף'))}
      trigger={<button type="button" className="focus-ring" disabled={busy} aria-label={tr(L('Remove from page', 'Удалить со страницы', 'הסרה מהדף'))} title={tr(L('Remove from page', 'Удалить со страницы', 'הסרה מהדף'))}><FileMinus2 size={18} aria-hidden="true" /></button>}>
    <div role="group" aria-label={tr(L('Remove from page confirmation', 'Подтверждение удаления со страницы', 'אישור הסרה מהדף'))}>
      <p>{tr(L('Remove this block from this page? The component and its versions will remain available.', 'Удалить этот блок со страницы? Компонент и его версии останутся доступными.', 'להסיר את הבלוק מהדף הזה? הרכיב והגרסאות שלו יישארו זמינים.'))}</p>
      <button type="button" className="focus-ring" disabled={busy} onClick={() => void save()}>{tr(L('Confirm removal from page', 'Подтвердить удаление со страницы', 'אישור הסרה מהדף'))}</button>
      <button type="button" className="focus-ring" data-popover-autofocus disabled={busy} onClick={() => { setConfirm(false); setError(''); }}>{tr(L('Cancel', 'Отмена', 'ביטול'))}</button>
    </div>
    {error && <p role="alert">{error}</p>}
    </VersionToolsPopover>
    {error && !confirm && <VersionControlError anchor={visibilityButton}>{error}</VersionControlError>}
  </div>;
}
