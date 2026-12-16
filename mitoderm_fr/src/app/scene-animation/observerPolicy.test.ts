import { afterEach, expect, it, vi } from 'vitest';
import { createSceneResizeObserver } from './observerPolicy';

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
