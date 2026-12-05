import { useRef, type ReactNode } from 'react';
import { L, useOptionalLang } from '@i18n/i18n';
import { DragHandle } from '@app/editor-tools/DragHandle';
import { usePanelDrag } from '@app/editor-tools/usePanelDrag';

export function LinkAreasDialog({ label, owner, onClose, children }: { label: string; owner: string; onClose(): void; children: ReactNode }) {
  const language = useOptionalLang(), tr = language?.tr ?? (value => value.ru);
  const panel = useRef<HTMLElement>(null);
  const { offset, handleProps } = usePanelDrag(panel);
  return <aside ref={panel} className="link-areas-panel" data-editor-tools role="dialog" aria-label={`${label}: ${owner}`} dir={language?.dir ?? 'ltr'}
    style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
    onKeyDown={event => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); onClose(); } }}
    onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
    <header>
      <strong>{label} · {owner}</strong>
      <button type="button" aria-label={tr(L('Close area settings', 'Закрыть настройки областей', 'סגירת הגדרות אזורים'))} onClick={onClose}>×</button>
    </header>
    <DragHandle {...handleProps} label={tr(L('Move panel', 'Переместить панель', 'הזזת הלוח'))}
      hint={tr(L('Drag this handle or use arrow keys (Shift: larger step)', 'Потяните за ручку или используйте стрелки (Shift: крупный шаг)', 'גררו בידית או השתמשו בחצים (Shift: צעד גדול)'))} />
    <div className="link-areas-panel__body">{children}</div>
  </aside>;
}
