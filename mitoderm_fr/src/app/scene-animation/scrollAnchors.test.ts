import { afterEach, expect, it, vi } from 'vitest';
import { rangeProgress, readAnchor } from './scrollAnchors';
const viewport = { top: 0, left: 0, width: 1200, height: 800 };
afterEach(() => { document.body.innerHTML = ''; });
it('uses section top at the top as 0% and footer arrival at the bottom as 100%, reversibly', () => {
  expect(rangeProgress(0, 2800, viewport)).toBe(0);
  expect(rangeProgress(-1000, 1800, viewport)).toBe(.5);
  expect(rangeProgress(-2000, 800, viewport)).toBe(1);
  expect(rangeProgress(-500, 2300, viewport)).toBe(.25);
  expect(rangeProgress(100, 2900, viewport)).toBeLessThan(0);
  expect(rangeProgress(-2200, 600, viewport)).toBeGreaterThan(1);
  expect(rangeProgress(0, 500, viewport)).toBeUndefined();
});
it('returns no progress for missing or invalid selectors and adapts to layout changes', () => {
  document.body.innerHTML = '<section id="start"></section><footer></footer>';
  const start = document.querySelector('#start')!, end = document.querySelector('footer')!;
  vi.spyOn(start, 'getBoundingClientRect').mockReturnValue({ top: -500, height: 800 } as DOMRect);
  const footer = vi.spyOn(end, 'getBoundingClientRect').mockReturnValue({ top: window.innerHeight + 500 } as DOMRect);
  const anchor = { id: 'a', name: 'Range', selector: '#start', endSelector: 'footer' };
  expect(readAnchor(anchor)?.progress).toBe(.5);
  footer.mockReturnValue({ top: window.innerHeight + 1500 } as DOMRect);
  expect(readAnchor(anchor)?.progress).toBe(.25);
  expect(readAnchor({ ...anchor, endSelector: '#missing' })).toBeUndefined();
  expect(readAnchor({ ...anchor, selector: '[' })).toBeUndefined();
});
it('measures both endpoints against a shared nested scroll viewport', () => {
  document.body.innerHTML = '<div id="scroll" style="overflow-y:auto"><section></section><footer></footer></div>';
  const scroller = document.querySelector('#scroll')!, start = document.querySelector('section')!, end = document.querySelector('footer')!;
  Object.defineProperties(scroller, { clientHeight: { value: 600 }, scrollHeight: { value: 3000 }, clientWidth: { value: 1000 } });
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ top: 100, left: 20 } as DOMRect);
  vi.spyOn(start, 'getBoundingClientRect').mockReturnValue({ top: -400, height: 600 } as DOMRect);
  vi.spyOn(end, 'getBoundingClientRect').mockReturnValue({ top: 1200 } as DOMRect);
  expect(readAnchor({ id: 'a', name: 'A', selector: 'section', endSelector: 'footer' })).toEqual({ progress: .5, viewport: { top: 100, left: 20, width: 1000, height: 600 } });
});
it('ignores the editor footer when resolving a page footer selector', () => {
  document.body.innerHTML = '<section id="start"><div class="scene-editor"><footer></footer></div></section><footer data-version="v4"></footer>';
  const start = document.querySelector('#start')!, end = document.querySelector('footer[data-version]')!;
  vi.spyOn(start, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 800 } as DOMRect);
  vi.spyOn(end, 'getBoundingClientRect').mockReturnValue({ top: window.innerHeight + 1000 } as DOMRect);
  expect(readAnchor({ id: 'a', name: 'Range', selector: '#start', endSelector: 'footer' })?.progress).toBe(0);
});
it('uses screen-space viewport dimensions when the editor scrollport is scaled', () => {
  document.body.innerHTML = '<div id="scroll" style="overflow-y:auto"><section></section><footer></footer></div>';
  const scroller = document.querySelector('#scroll')!, start = document.querySelector('section')!, end = document.querySelector('footer')!;
  Object.defineProperties(scroller, { clientHeight: { value: 600 }, scrollHeight: { value: 3000 }, clientWidth: { value: 1000 }, offsetHeight: { value: 600 }, offsetWidth: { value: 1000 } });
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ top: 100, left: 20, width: 500, height: 300 } as DOMRect);
  vi.spyOn(start, 'getBoundingClientRect').mockReturnValue({ top: -400, height: 300 } as DOMRect);
  vi.spyOn(end, 'getBoundingClientRect').mockReturnValue({ top: 900 } as DOMRect);
  expect(readAnchor({ id: 'a', name: 'A', selector: 'section', endSelector: 'footer' })).toEqual({ progress: .5, viewport: { top: 100, left: 20, width: 500, height: 300 } });
});
it('uses the document position of a fixed header and scopes the range to Exocell Mask', async () => {
  const { BUILTIN_PRESETS } = await import('./presets');
  document.body.innerHTML = '<div class="mito-site"><div data-scene-anchor="site-header"></div><header style="position:fixed;top:0"></header><main data-scene-page="product/exocell-mask"></main><footer data-version="v4"></footer></div>';
  const marker = document.querySelector('[data-scene-anchor="site-header"]')!, end = document.querySelector('footer')!;
  let scroll = 0;
  vi.spyOn(marker, 'getBoundingClientRect').mockImplementation(() => ({ top: -scroll, height: 0 } as DOMRect));
  vi.spyOn(end, 'getBoundingClientRect').mockImplementation(() => ({ top: 2000 + window.innerHeight - scroll } as DOMRect));
  const anchor = BUILTIN_PRESETS[0].project.anchors[0];
  expect(readAnchor(anchor)?.progress).toBe(0);
  scroll = 1000; expect(readAnchor(anchor)?.progress).toBe(.5);
  scroll = 2000; expect(readAnchor(anchor)?.progress).toBe(1);
  document.querySelector('main')!.removeAttribute('data-scene-page');
  expect(readAnchor(anchor)).toBeUndefined();
});
it('also resolves saved selectors pointing directly at Navbar through its flow marker', () => {
  document.body.innerHTML = '<div data-scene-anchor="site-header"></div><header data-scene-scroll-anchor="site-header" style="position:fixed;top:0"></header><footer></footer>';
  vi.spyOn(document.querySelector('header')!, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 76 } as DOMRect);
  vi.spyOn(document.querySelector('[data-scene-anchor]')!, 'getBoundingClientRect').mockReturnValue({ top: -1000, height: 0 } as DOMRect);
  vi.spyOn(document.querySelector('footer')!, 'getBoundingClientRect').mockReturnValue({ top: window.innerHeight + 1000, height: 200 } as DOMRect);
  expect(readAnchor({ id: 'a', name: 'Range', selector: 'header', endSelector: 'footer' })?.progress).toBe(.5);
});
