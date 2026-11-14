import { afterEach, expect, it, vi } from 'vitest';
import { observeSceneVisibility } from './sceneVisibility';
afterEach(() => vi.unstubAllGlobals());
it('wakes on visibility transitions, ignores duplicate entries, and disconnects on cleanup', () => {
  let notify: IntersectionObserverCallback;
  const observe = vi.fn(), disconnect = vi.fn();
  vi.stubGlobal('IntersectionObserver', class { constructor(callback: IntersectionObserverCallback) { notify = callback; } observe = observe; disconnect = disconnect; });
  const host = document.createElement('div'), wake = vi.fn(), visibility = observeSceneVisibility(host, wake);
  const entry = (isIntersecting: boolean) => notify([{ target: host, isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver);
  expect(observe).toHaveBeenCalledWith(host); expect(visibility.visible).toBe(true);
  entry(false); entry(false); expect(visibility.visible).toBe(false); expect(wake).toHaveBeenCalledOnce();
  entry(true); expect(visibility.visible).toBe(true); expect(wake).toHaveBeenCalledTimes(2);
  visibility.dispose(); entry(false); expect(disconnect).toHaveBeenCalledOnce(); expect(wake).toHaveBeenCalledTimes(2);
});
it('keeps rendering available when IntersectionObserver is unsupported', () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  const visibility = observeSceneVisibility(document.createElement('div'), vi.fn());
  expect(visibility.visible).toBe(true); expect(() => visibility.dispose()).not.toThrow();
});
