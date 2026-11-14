import { isSceneEditorScroll } from '../scrollAnchors';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { EDITOR_SELECTOR, targetAt, type AnchorTarget, type PickMode } from './targets';
import './AnchorPicker.css';

export function AnchorHighlight({ element }: { element?: Element | null }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!element) { setRect(null); return; }
    const measure = () => setRect(element.isConnected ? element.getBoundingClientRect() : null);
    const onScroll = (event: Event) => { if (!isSceneEditorScroll(event)) measure(); };
    measure(); window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure); observer?.observe(element);
    return () => { window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', measure); observer?.disconnect(); };
  }, [element]);
  return rect ? createPortal(<div data-editor-tools aria-hidden="true" className="scene-anchor-highlight" style={{ left: rect.left, top: rect.top, width: rect.width, height: Math.max(3, rect.height) }} />, document.body) : null;
}
export function AnchorPicker({ onChoose, onCancel }: { onChoose(target: AnchorTarget): void; onCancel(): void }) {
  const [mode, setMode] = useState<PickMode>('auto'), [target, setTarget] = useState<AnchorTarget>();
  const [error, setError] = useState('');
  useEffect(() => {
    const resolve = (event: Event) => event.target instanceof Element ? targetAt(event.target, mode) : undefined;
    const move = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(EDITOR_SELECTOR)) return;
      setTarget(resolve(event)); setError('');
    };
    const click = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(EDITOR_SELECTOR)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      const picked = resolve(event);
      if (picked) onChoose(picked);
      else setError('Нет однозначного якоря. Выберите компонент, заголовок или элемент списка с постоянным ключом.');
    };
    const block = (event: Event) => {
      if (event.target instanceof Element && !event.target.closest(EDITOR_SELECTOR)) { event.preventDefault(); event.stopImmediatePropagation(); }
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); onCancel(); }
      else if (event.key === 'Enter' && target && !(event.target instanceof Element && event.target.closest(EDITOR_SELECTOR))) { event.preventDefault(); event.stopImmediatePropagation(); onChoose(target); }
    };
    document.addEventListener('pointermove', move, true);
    window.addEventListener('click', click, true); window.addEventListener('auxclick', block, true);
    window.addEventListener('pointerdown', block, true); window.addEventListener('mousedown', block, true);
    window.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointermove', move, true);
      window.removeEventListener('click', click, true); window.removeEventListener('auxclick', block, true);
      window.removeEventListener('pointerdown', block, true); window.removeEventListener('mousedown', block, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [mode, target, onChoose, onCancel]);
  return createPortal(<><div className="scene-anchor-picker" data-editor-tools role="dialog" aria-label="Выбор якоря на странице" dir="ltr">
    <strong>Наведите на элемент и нажмите на него</strong><p>Можно прокручивать страницу. Клик выберет якорь; ссылка не откроется. Esc — отмена.</p>
    <label>Что выбирать<select aria-label="Тип выбора якоря" value={mode} onChange={event => { setMode(event.target.value as PickMode); setTarget(undefined); }}><option value="auto">Автоматически</option><option value="component">Компонент целиком</option><option value="item">Элемент списка</option><option value="heading">Заголовок</option></select></label>
    <p role="status">{error || (target ? `${target.kind}: ${target.name}` : 'Наведите на компонент или карточку')}</p>
    <button type="button" onClick={onCancel}>Отменить выбор</button>
  </div><AnchorHighlight element={target?.element} /></>, document.body);
}
