import { afterEach, expect, it, vi } from 'vitest';
import { scrollAnchorGeometry } from './scrollGeometry';
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });
it('scopes the flow marker to the same site instance and preserves child offsets and height', () => {
  document.body.innerHTML = '<div><div data-scene-anchor="header"></div></div><div id="site"><div data-scene-anchor="header"></div><header data-scene-scroll-anchor="header"><h1>Title</h1></header></div>';
  const marker = document.querySelector('#site > div')!, owner = document.querySelector('header')!, heading = document.querySelector('h1')!;
  vi.spyOn(marker, 'getBoundingClientRect').mockReturnValue({ top: -500, height: 0 } as DOMRect);
  vi.spyOn(owner, 'getBoundingClientRect').mockReturnValue({ top: 20, height: 76 } as DOMRect);
  vi.spyOn(heading, 'getBoundingClientRect').mockReturnValue({ top: 30, height: 24 } as DOMRect);
  expect(scrollAnchorGeometry(heading)).toEqual({ element: marker, rect: { top: -490, height: 24 } });
});
it('reports missing or ambiguous flow markers instead of freezing progress', () => {
  document.body.innerHTML = '<header data-scene-scroll-anchor="header"></header>';
  const header = document.querySelector('header')!;
  expect(() => scrollAnchorGeometry(header)).toThrow(/Не найдена точка прокрутки/);
  for (let i = 0; i < 2; i++) { const marker = document.createElement('div'); marker.dataset.sceneAnchor = 'header'; document.body.append(marker); }
  expect(() => scrollAnchorGeometry(header)).toThrow(/Неоднозначная точка прокрутки/);
});
