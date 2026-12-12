import { useRef, useState } from 'react';
import { editorFetch } from '../auth/api';
import { L, useLang } from '@i18n/i18n';
import type { ComponentPlacement } from './ComponentPlacement';
import { usePageBlock } from './PageBlock';
import { Eye, EyeOff, FileMinus2 } from 'lucide-react';
import { VersionToolsPopover } from './VersionToolsPopover';
import { VersionControlError } from './VersionControlError';

/** Persisted page-slot operations; previews and global component deletion are separate. */
export function PagePlacementActions({ placement }: { placement: ComponentPlacement }) {
  const page = usePageBlock(placement);
  const { tr } = useLang();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const visibilityButton = useRef<HTMLButtonElement>(null);
  if (!page) return null;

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
