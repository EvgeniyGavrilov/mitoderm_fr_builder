import { afterEach, expect, it, vi } from 'vitest';
import { createSceneResizeObserver, createSceneWidthResizeObserver } from './observerPolicy';

afterEach(() => { window.history.pushState({}, '', '/'); vi.unstubAllGlobals(); });

it('disables scene resize observers only with the explicit no-resize query flag', () => {
  const observer = vi.fn();
  vi.stubGlobal('ResizeObserver', class { constructor(callback: ResizeObserverCallback) { observer(callback); } });
  window.history.pushState({}, '', '/');
  expect(createSceneResizeObserver(() => {})).not.toBeNull();
  expect(observer).toHaveBeenCalledOnce();
  window.history.pushState({}, '', '/?no-resize=1');
  expect(createSceneResizeObserver(() => {})).toBeNull();
  expect(observer).toHaveBeenCalledOnce();
});

it('ignores initial and height-only entries and reports only actual width changes', () => {
  let trigger!: ResizeObserverCallback;
  vi.stubGlobal('ResizeObserver', class { constructor(callback: ResizeObserverCallback) { trigger = callback; } });
  const listener = vi.fn(), target = document.createElement('div');
  const observer = createSceneWidthResizeObserver(listener)!;
  const entry = (width: number, height: number) => ({ target, contentRect: { width, height } } as ResizeObserverEntry);
  trigger([entry(390, 800)], observer);
  trigger([entry(390, 700)], observer);
  trigger([entry(390, 900)], observer);
  expect(listener).not.toHaveBeenCalled();
  trigger([entry(400, 900)], observer);
  expect(listener).toHaveBeenCalledOnce();
  trigger([entry(400, 800)], observer);
  expect(listener).toHaveBeenCalledOnce();
});
