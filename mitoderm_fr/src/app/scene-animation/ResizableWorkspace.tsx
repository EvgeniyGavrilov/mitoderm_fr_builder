import { Children, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const minimum = 120, defaultWidth = 190;
export function ResizableWorkspace({ storageKey, children }: { storageKey: string; children: ReactNode }) {
  const key = `${storageKey}:sidebar-width`;
  const host = useRef<HTMLDivElement>(null);
  const [preferred, setPreferred] = useState(defaultWidth), [maximum, setMaximum] = useState(520), [dragging, setDragging] = useState(false);
  const drag = useRef<{ pointer: number; x: number; width: number; latest: number } | null>(null);
  const bound = (value: number) => Math.round(Math.max(minimum, Math.min(maximum, value)));
  const width = bound(preferred);
  const [sidebar, content] = Children.toArray(children);
  useEffect(() => {
    try { const saved = Number(localStorage.getItem(key)); setPreferred(Number.isFinite(saved) && saved >= minimum && saved <= 520 ? saved : defaultWidth); }
    catch { setPreferred(defaultWidth); }
  }, [key]);
  useLayoutEffect(() => {
    const measure = () => { const available = host.current?.getBoundingClientRect().width; if (available) setMaximum(Math.max(minimum, Math.min(520, available - 168))); };
    measure(); const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (host.current) observer?.observe(host.current);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  function save(value: number) { const next = bound(value); setPreferred(next); try { localStorage.setItem(key, String(next)); } catch { /* Resizing still works for this session. */ } }
  return <div ref={host} className="scene-editor__workspace" data-resizing={dragging || undefined} style={{ gridTemplateColumns: `${width}px 8px minmax(0, 1fr)` }}>
    {sidebar}
    <div className="scene-editor__sidebar-resize" role="separator" aria-label="Ширина меню объектов" aria-orientation="vertical" aria-valuemin={minimum} aria-valuemax={maximum} aria-valuenow={width} aria-valuetext={`${width} px`} tabIndex={0}
      onPointerDown={event => { if (event.button !== 0) return; event.preventDefault(); event.currentTarget.focus(); drag.current = { pointer: event.pointerId, x: event.clientX, width, latest: width }; setDragging(true); event.currentTarget.setPointerCapture?.(event.pointerId); }}
      onPointerMove={event => { const current = drag.current; if (!current || current.pointer !== event.pointerId) return; current.latest = bound(current.width + event.clientX - current.x); setPreferred(current.latest); }}
      onPointerUp={event => { const current = drag.current; if (!current || current.pointer !== event.pointerId) return; save(current.latest); drag.current = null; setDragging(false); event.currentTarget.releasePointerCapture?.(event.pointerId); }}
      onPointerCancel={() => { if (drag.current) setPreferred(drag.current.width); drag.current = null; setDragging(false); }}
      onLostPointerCapture={() => { if (drag.current) { save(drag.current.latest); drag.current = null; setDragging(false); } }}
      onDoubleClick={() => save(defaultWidth)}
      onKeyDown={event => {
        const next = event.key === 'ArrowLeft' ? width - (event.shiftKey ? 32 : 8) : event.key === 'ArrowRight' ? width + (event.shiftKey ? 32 : 8) : event.key === 'Home' ? minimum : event.key === 'End' ? maximum : undefined;
        if (next !== undefined) { event.preventDefault(); save(next); }
      }} />
    {content}
  </div>;
}
