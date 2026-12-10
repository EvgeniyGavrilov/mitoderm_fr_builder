import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const directions: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Attach handleProps only to a dedicated handle. Bounds default to the viewport. */
export function usePanelDrag(panel: RefObject<HTMLElement | null>, boundsSelector?: string, boundedElementSelector?: string, inset = 0) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const position = useRef(offset);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ pointerId: number; x: number; y: number; lastX: number; lastY: number; offset: typeof offset; limits: ReturnType<typeof limits> } | null>(null);
  function limits() {
    const bounds = boundsSelector ? panel.current!.closest(boundsSelector)?.getBoundingClientRect() : undefined;
    const boundedElement = bounds && boundedElementSelector ? panel.current!.querySelector(boundedElementSelector) : null;
    const rect = (boundedElement ?? panel.current!).getBoundingClientRect();
    const insetX = bounds ? Math.min(inset, Math.max(0, (bounds.width - rect.width) / 2)) : 0;
    const insetY = bounds ? Math.min(inset, Math.max(0, (bounds.height - rect.height) / 2)) : 0;
    const left = (bounds?.left ?? 0) + insetX, top = (bounds?.top ?? 0) + insetY;
    return {
      minX: position.current.x + left - rect.left,
      maxX: position.current.x + Math.max(left, (bounds?.right ?? window.innerWidth) - insetX - rect.width) - rect.left,
      minY: position.current.y + top - rect.top,
      maxY: position.current.y + Math.max(top, (bounds?.bottom ?? window.innerHeight) - insetY - rect.height) - rect.top,
    };
  }
  function move(x: number, y: number, bounds = limits()) {
    const next = { x: clamp(x, bounds.minX, bounds.maxX), y: clamp(y, bounds.minY, bounds.maxY) };
    if (next.x === position.current.x && next.y === position.current.y) return;
    position.current = next;
    setOffset(next);
  }
  const stop = (event: PointerEvent<HTMLButtonElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  useEffect(() => {
    const fit = () => {
      if (!panel.current) return;
      const bounds = limits();
      move(position.current.x, position.current.y, bounds);
      // Rebase a captured gesture after a viewport or panel size change.
      if (drag.current) drag.current = { ...drag.current, x: drag.current.lastX, y: drag.current.lastY, offset: position.current, limits: bounds };
    };
    window.addEventListener('resize', fit);
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(fit);
    if (panel.current) observer?.observe(panel.current);
    const boundsElement = boundsSelector && panel.current?.closest(boundsSelector);
    if (boundsElement) observer?.observe(boundsElement);
    return () => { window.removeEventListener('resize', fit); observer?.disconnect(); };
  }, [panel, boundsSelector, boundedElementSelector, inset]);
  return {
    offset,
    handleProps: {
      'data-dragging': dragging || undefined,
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        event.stopPropagation();
        if (event.button !== 0 || drag.current || !panel.current) return;
        event.preventDefault(); event.currentTarget.focus();
        drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, offset: position.current, limits: limits() };
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setDragging(true);
      },
      onPointerMove(event: PointerEvent<HTMLButtonElement>) {
        const current = drag.current;
        if (!current || current.pointerId !== event.pointerId) return;
        event.stopPropagation();
        current.lastX = event.clientX; current.lastY = event.clientY;
        move(current.offset.x + event.clientX - current.x, current.offset.y + event.clientY - current.y, current.limits);
      },
      onPointerUp: stop, onPointerCancel: stop, onLostPointerCapture: stop,
      onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        const direction = directions[event.key];
        if (!direction || drag.current || !panel.current) return;
        event.preventDefault(); event.stopPropagation();
        const step = event.shiftKey ? 50 : 10;
        move(position.current.x + direction[0] * step, position.current.y + direction[1] * step);
      },
    },
  };
}
