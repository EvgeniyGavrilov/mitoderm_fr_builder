import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { componentLayoutRoots } from '@app/component-layout/ComponentLayout';
import { createSceneResizeObserver, sceneResizeDisabled } from '@app/scene-animation/observerPolicy';
import { LinkAreas } from './LinkAreas';
import type { LayerController } from './useLayerState';
import './link-areas.css';

/** Markers preserve flex/grid roots and the permanent content/scroll zones. */
export function LayerOverlay({ controller: c, children }: { controller: LayerController; children: ReactNode }) {
  const value = c.editing ? c.document : c.saved;
  const start = useRef<HTMLSpanElement>(null), end = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [mobile, setMobile] = useState(() => window.innerWidth < 768);
  const [controlHeld, setControlHeld] = useState(false);
  useEffect(() => {
    if (!value.enabled) return;
    const resize = () => setMobile(window.innerWidth < 768);
    const key = (event: KeyboardEvent) => setControlHeld(event.ctrlKey);
    const blur = () => setControlHeld(false);
    resize();
    window.addEventListener('resize', resize); window.addEventListener('keydown', key); window.addEventListener('keyup', key); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('resize', resize); window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); window.removeEventListener('blur', blur); };
  }, [value.enabled]);
  useLayoutEffect(() => {
    if (!value.enabled) { setBox(null); return; }
    const observed = new Set<HTMLElement>();
    const resizeObserver = createSceneResizeObserver(measure);
    const mutationObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(measure);
    const container = start.current?.parentElement;
    if (container) mutationObserver?.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'inert', 'data-scene-anchor-state'] });
    function measure() {
      const boxes: DOMRect[] = [];
      let node = start.current?.nextElementSibling;
      while (node && node !== end.current) {
        for (const root of componentLayoutRoots(node)) {
          if (root.hasAttribute('hidden') || root.hasAttribute('data-editor-tools') || root.hasAttribute('data-component-link-areas')) continue;
          if (!observed.has(root)) { observed.add(root); resizeObserver?.observe(root); }
          const style = getComputedStyle(root), rect = root.getBoundingClientRect();
          if (style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0) boxes.push(rect);
        }
        node = node.nextElementSibling;
      }
      let next = null;
      if (boxes.length) {
        const left = Math.min(...boxes.map(box => box.left)), top = Math.min(...boxes.map(box => box.top));
        next = { left, top, width: Math.max(...boxes.map(box => box.right)) - left, height: Math.max(...boxes.map(box => box.bottom)) - top };
      }
      setBox(old => JSON.stringify(old) === JSON.stringify(next) ? old : next);
    }
    measure();
    window.addEventListener('scroll', measure, true);
    if (!sceneResizeDisabled()) window.addEventListener('resize', measure);
    return () => {
      resizeObserver?.disconnect(); mutationObserver?.disconnect();
      window.removeEventListener('scroll', measure, true); window.removeEventListener('resize', measure);
    };
  }, [value.enabled, c.owner]);
  const editing = c.editing && c.error !== 'source' && !c.saving;
  return <>
    <span hidden aria-hidden="true" ref={start} />{children}<span hidden aria-hidden="true" ref={end} />
    {box && value.enabled && createPortal(<div className="component-link-areas" data-link-areas-owner={c.owner} data-control-held={controlHeld || undefined} style={{ ...box, zIndex: c.editing ? 65 : 40 }}>
      <LinkAreas value={value} onChange={c.change} editing={editing} viewport={c.viewport ?? (mobile ? 'mobile' : 'desktop')} controls={false} interactive={!c.editing}
        drawing={c.drawing} onFinishDrawing={c.finishPolygon} onCancelDrawing={c.cancelPolygon} onUndoDrawing={c.undoPolygonPoint} />
    </div>, document.body)}
  </>;
}
