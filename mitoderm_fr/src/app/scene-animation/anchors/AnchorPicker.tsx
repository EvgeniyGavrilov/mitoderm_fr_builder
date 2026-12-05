import { DragHandle } from '../../editor-tools/DragHandle';
import { usePanelDrag } from '../../editor-tools/usePanelDrag';
import { isSceneEditorScroll } from '../scrollAnchors';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EDITOR_SELECTOR, resolvePageTarget, targetAt, type AnchorTarget, type PickMode } from './targets';
import './AnchorPicker.css';

function highlightRect(element: Element): DOMRect | null {
  if (!element.isConnected) return null;
  const rect = element.getBoundingClientRect();
  const viewport = element.closest<HTMLElement>('[data-scene-video-window]');
  if (!viewport) return rect;
  if (viewport.inert || viewport.hasAttribute('inert')) return null;
  // Video content may be much taller than its clipped, fixed window. Mark only
  // the visible part, not hidden text or inactive windows stacked offscreen.
  const box = viewport.getBoundingClientRect();
  const inset = viewport.style.clipPath.match(/^inset\(([^)]+)\)$/)?.[1].split(/\s+/).map(parseFloat) ?? [0, 0, 0, 0];
  const top = Math.max(rect.top, box.top + (inset[0] || 0));
  const left = Math.max(rect.left, box.left + (inset[3] || 0));
  const bottom = Math.min(rect.top + rect.height, box.top + box.height - (inset[2] || 0));
  const right = Math.min(rect.left + rect.width, box.left + box.width - (inset[1] || 0));
  return bottom > top && right > left ? new DOMRect(left, top, right - left, bottom - top) : null;
}
export function AnchorHighlight({ element }: { element?: Element | null }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!element) { setRect(null); return; }
    const measure = () => setRect(highlightRect(element));
    let frame = 0;
    const onScroll = (event: Event) => { if (!isSceneEditorScroll(event)) {
      measure(); cancelAnimationFrame(frame); frame = requestAnimationFrame(measure);
    } };
    measure(); window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure); observer?.observe(element);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', measure); observer?.disconnect(); };
  }, [element]);
  return rect ? createPortal(<div data-editor-tools aria-hidden="true" className="scene-anchor-highlight" style={{ left: rect.left, top: rect.top, width: rect.width, height: Math.max(3, rect.height) }} />, document.body) : null;
}
type AssignedAnchor = { selector: string; name: string };
const NO_ANCHORS: AssignedAnchor[] = [];
/** One set of listeners for all assigned blocks; never changes the page's styles. */
function AssignedHighlights({ anchors }: { anchors: readonly AssignedAnchor[] }) {
  const [marks, setMarks] = useState<{ element: Element; rect: DOMRect; names: string[] }[]>([]);
  useEffect(() => {
    const measure = () => {
      const groups = new Map<Element, string[]>();
      anchors.forEach((anchor, index) => {
        if (!anchor.selector.trim()) return;
        try {
          const element = resolvePageTarget(anchor.selector);
          const names = groups.get(element) ?? []; names.push(`${index + 1} · ${anchor.name}`); groups.set(element, names);
        } catch { /* Missing/ambiguous selectors must not prevent picking another block. */ }
      });
      setMarks([...groups].flatMap(([element, names]) => { const rect = highlightRect(element); return rect ? [{ element, names, rect }] : []; }));
    };
    let frame = 0;
    const scroll = (event: Event) => { if (!isSceneEditorScroll(event)) {
      measure(); cancelAnimationFrame(frame); frame = requestAnimationFrame(measure);
    } };
    measure(); window.addEventListener('scroll', scroll, true); window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(document.body);
    anchors.forEach(anchor => { try { observer?.observe(resolvePageTarget(anchor.selector)); } catch { /* Invalid draft. */ } });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', measure); observer?.disconnect(); };
  }, [anchors]);
  return <>{marks.map(({ rect, names }, index) => <div key={index} data-editor-tools aria-hidden="true" className="scene-anchor-highlight scene-anchor-highlight--assigned" style={{ pointerEvents: 'none', left: rect.left, top: rect.top, width: rect.width, height: Math.max(3, rect.height) }}><span style={{ top: Math.max(0, Math.min(rect.height - 24, -rect.top)) }}>{names.join(' / ')}</span></div>)}</>;
}
export function AnchorPicker({ onChoose, onCancel, initialMode = 'auto', anchors = NO_ANCHORS, targetFilter, targetError }: { onChoose(target: AnchorTarget): void; onCancel(): void; initialMode?: PickMode; anchors?: readonly AssignedAnchor[]; targetFilter?(target: AnchorTarget): boolean; targetError?: string }) {
  const [mode, setMode] = useState<PickMode>(initialMode), [target, setTarget] = useState<AnchorTarget>();
  const [error, setError] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const { offset, handleProps } = usePanelDrag(panel);
  useEffect(() => {
    const resolve = (event: Event) => {
      const selected = event.target instanceof Element ? targetAt(event.target, mode) : undefined;
      return selected && (!targetFilter || targetFilter(selected)) ? selected : undefined;
    };
    const move = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(EDITOR_SELECTOR)) return;
      setTarget(resolve(event)); setError('');
    };
    const choose = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(EDITOR_SELECTOR)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      const picked = resolve(event);
      if (picked) onChoose(picked);
      else setError(targetError ?? (mode === 'action' ? 'Выберите кнопку или ссылку с уникальным id или постоянным ключом.' : 'Нет однозначного якоря. Выберите компонент, заголовок или элемент списка с постоянным ключом.'));
    };
    const disabledAction = (event: PointerEvent) => {
      if (mode !== 'action' || event.button !== 0 || !(event.target instanceof Element) || event.target.closest(EDITOR_SELECTOR) || !event.target.closest(':disabled')) return;
      choose(event);
    };
    const click = (event: MouseEvent) => choose(event);
    const block = (event: Event) => {
      if (event.target instanceof Element && !event.target.closest(EDITOR_SELECTOR)) { event.preventDefault(); event.stopImmediatePropagation(); }
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); onCancel(); }
      else if (event.key === 'Enter' && target && !(event.target instanceof Element && event.target.closest(EDITOR_SELECTOR))) { event.preventDefault(); event.stopImmediatePropagation(); onChoose(target); }
    };
    document.addEventListener('pointermove', move, true);
    window.addEventListener('click', click, true); window.addEventListener('auxclick', block, true);
    window.addEventListener('pointerdown', disabledAction, true); window.addEventListener('pointerdown', block, true); window.addEventListener('mousedown', block, true);
    window.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointermove', move, true);
      window.removeEventListener('click', click, true); window.removeEventListener('auxclick', block, true);
      window.removeEventListener('pointerdown', disabledAction, true); window.removeEventListener('pointerdown', block, true); window.removeEventListener('mousedown', block, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [mode, target, onChoose, onCancel, targetFilter, targetError]);
  return createPortal(<><div ref={panel} className="scene-anchor-picker" style={{ transform: `translateX(-50%) translate(${offset.x}px, ${offset.y}px)` }} data-editor-tools role="dialog" aria-label="Выбор якоря на странице" dir="ltr">
    <DragHandle {...handleProps} label="Переместить панель" hint="Потяните за ручку или используйте стрелки (Shift: крупный шаг)" />
    <strong>Наведите на элемент и нажмите на него</strong><p>Можно прокручивать страницу. Клик выберет якорь; ссылка не откроется. Esc — отмена.</p>
    {anchors.some(anchor => anchor.selector.trim()) && <p className="scene-anchor-picker__legend">Фиолетовые рамки — назначенные якоря; зелёная — текущий выбор.</p>}
    <label>Что выбирать<select aria-label="Тип выбора якоря" value={mode} onChange={event => { setMode(event.target.value as PickMode); setTarget(undefined); }}><option value="auto">Автоматически</option><option value="component">Компонент целиком</option><option value="item">Элемент списка</option><option value="heading">Заголовок</option><option value="action">Кнопка или ссылка</option></select></label>
    <p role="status">{error || (target ? `${target.kind}: ${target.name}` : 'Наведите на компонент или карточку')}</p>
    <button type="button" onClick={onCancel}>Отменить выбор</button>
  </div><AssignedHighlights anchors={anchors} /><AnchorHighlight element={target?.element} /></>, document.body);
}
