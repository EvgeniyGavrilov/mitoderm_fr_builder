import { expect, it, vi } from 'vitest';
import { createScrollSceneOverlay } from './scrollSceneOverlay';
it('pins the existing canvas without moving its section, blocks no input and restores it on exit', () => {
  const host = document.createElement('div'), canvas = document.createElement('canvas');
  host.append(canvas); document.body.append(host);
  vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({ left: 40, top: -500, width: 900, height: 700 } as DOMRect);
  const pin = createScrollSceneOverlay(canvas, host);
  pin.update({ top: 100, left: 20, width: 1000, height: 600 });
  const overlay = document.querySelector<HTMLElement>('[data-scene-scroll-overlay]')!;
  expect(canvas.parentElement).toBe(overlay); expect(host.parentElement).toBe(document.body);
  expect(overlay.style.pointerEvents).toBe('none'); expect(overlay.style.height).toBe('600px');
  expect(canvas.style.left).toBe('20px'); expect(canvas.style.top).toBe('0px');
  pin.update(null); expect(canvas.parentElement).toBe(host); expect(canvas.style.position).toBe('');
  expect(document.querySelector('[data-scene-scroll-overlay]')).toBeNull();
  pin.update({ top: 0, left: 0, width: 1000, height: 700 }); pin.dispose();
  expect(canvas.parentElement).toBe(host); expect(document.querySelector('[data-scene-scroll-overlay]')).toBeNull(); host.remove();
});
