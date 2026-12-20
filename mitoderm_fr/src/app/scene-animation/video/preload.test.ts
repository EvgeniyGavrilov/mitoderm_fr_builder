import { afterEach, expect, it, vi } from 'vitest';
import { createVideoPreload } from './preload';
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function setup() {
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => `blob:${Math.random()}`), revokeObjectURL: vi.fn() });
  const media = [document.createElement('video'), document.createElement('video')];
  return media;
}
it('locks scroll until BOTH full response bodies and both first frames are ready', async () => {
  const media = setup(); let finish!: (value: Blob) => void;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: true, blob: () => Promise.resolve(new Blob(['a'])) })
    .mockResolvedValueOnce({ ok: true, blob: () => new Promise<Blob>(resolve => { finish = resolve; }) }));
  const gate = createVideoPreload();
  const loading = gate.load(media, ['/a.mp4', '/b.mp4']);
  expect(document.querySelector('[role=status]')).toHaveTextContent('Загрузка видео');
  const wheel = new WheelEvent('wheel', { cancelable: true }); window.dispatchEvent(wheel); expect(wheel.defaultPrevented).toBe(true);
  await Promise.resolve(); await Promise.resolve();
  expect(gate.loading).toBe(true);
  finish(new Blob(['b']));
  await vi.waitFor(() => expect(media[0].src).toContain('blob:'));
  media[0].dispatchEvent(new Event('loadeddata'));
  expect(gate.loading).toBe(true);
  media[1].dispatchEvent(new Event('loadeddata')); await loading;
  expect(gate.loading).toBe(false);
  expect(document.querySelector('[role=status]')).toBeNull();
  const next = new WheelEvent('wheel', { cancelable: true }); window.dispatchEvent(next); expect(next.defaultPrevented).toBe(false);
  gate.dispose(); expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
});
it('unlocks on errors and restores existing overflow styles', async () => {
  const media = setup(); document.documentElement.style.overflow = 'clip';
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  const gate = createVideoPreload();
  await expect(gate.load(media, ['/a', '/b'])).rejects.toThrow('offline');
  expect(document.documentElement.style.overflow).toBe('clip');
  expect(document.querySelector('[role=alert]')).toBeInTheDocument();
  gate.dispose(); document.documentElement.style.overflow = '';
});
it('cancels a load on disposal without leaving a scroll lock or loader', async () => {
  const media = setup();
  vi.stubGlobal('fetch', vi.fn((_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError'))))));
  const gate = createVideoPreload(), loading = gate.load(media, ['/a', '/b']);
  gate.dispose(); await expect(loading).rejects.toThrow();
  expect(document.querySelector('[role=status]')).toBeNull();
  expect(document.documentElement.style.overflow).not.toBe('hidden');
});

it('keeps shared locks until every loading scene releases them, while editor controls stay usable', () => {
  setup();
  const first = createVideoPreload(), second = createVideoPreload();
  const scroller = document.createElement('div'); scroller.style.overflow = 'auto'; document.body.append(scroller);
  first.setRoot(scroller);
  const editor = document.createElement('div'); editor.className = 'scene-editor'; document.body.append(editor);
  const event = new WheelEvent('wheel', { cancelable: true, bubbles: true }); editor.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
  first.dispose();
  expect(scroller.style.overflow).toBe('auto');
  expect(document.documentElement.style.overflow).toBe('hidden');
  second.dispose();
  expect(document.documentElement.style.overflow).not.toBe('hidden');
});
