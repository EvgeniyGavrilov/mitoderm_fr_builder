import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { Component as V1 } from './v1/Component';
import { Component as V2 } from './v2/Component';
import { Component as PublicComponent } from './index';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); Reflect.deleteProperty(document, 'elementsFromPoint'); });
const items = [{ id: 'section', name: 'Section', selector: '#tracked-section' }];
const measure = async () => {
  await act(async () => {
    fireEvent.scroll(window);
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  });
};

it.each([V1, V2, PublicComponent])('waits for the physical scroll zone to reach the viewport top in every detection path (%#)', async Menu => {
  let notify: IntersectionObserverCallback;
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: IntersectionObserverCallback) { notify = callback; }
    observe() {} disconnect() {} unobserve() {}
  });
  const view = renderWithLanguage(<><Menu items={items} />
    <div data-component-scroll-zone="" id="track">
      <div data-component-content-zone="" id="content"><section id="tracked-section"><span>Content</span></section></div>
    </div>
  </>);
  const nav = view.target.querySelector('nav')!;
  const track = view.target.querySelector('#track')!;
  const section = view.target.querySelector('#tracked-section')!;
  vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue({ bottom: 240 } as DOMRect);
  let top = 200;
  vi.spyOn(track, 'getBoundingClientRect').mockImplementation(() => ({ top, height: 1800 } as DOMRect));
  // The content can already be fixed at the viewport top while its track is below it.
  vi.spyOn(section, 'getBoundingClientRect').mockReturnValue({ top: 0 } as DOMRect);
  const hitTest = vi.fn(() => [document.body as Element]);
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: hitTest });
  await measure();
  act(() => notify!([{ target: section, isIntersecting: true,
    intersectionRect: { top: 241, height: 500, width: 800 },
  } as IntersectionObserverEntry], {} as IntersectionObserver));
  for (const hit of [section.firstElementChild!, view.target.querySelector('#content')!, track, document.body]) {
    hitTest.mockReturnValue([hit]);
    for (const position of [200, 1, 0, -100, 1]) {
      top = position;
      await measure();
      expect(nav.querySelector('[aria-current]') !== null, `hit=${hit.id || hit.tagName}, top=${top}`).toBe(top <= 0);
    }
  }
});

it.each([V1, V2, PublicComponent])('uses the section top when the neutral scroll wrapper has no box (%#)', async Menu => {
  const view = renderWithLanguage(<><Menu items={items} />
    <div data-component-scroll-zone="" style={{ display: 'contents' }}>
      <div data-component-content-zone="" style={{ display: 'contents' }}><section id="tracked-section" /></div>
    </div>
  </>);
  const section = view.target.querySelector('#tracked-section')!;
  let top = 200;
  vi.spyOn(section, 'getBoundingClientRect').mockImplementation(() => ({ top } as DOMRect));
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [section] });
  for (const position of [200, 1, 0, -100, 1]) {
    top = position;
    await measure();
    expect(view.target.querySelector('[aria-current]') !== null).toBe(top <= 0);
  }
});
