import { act, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { Component } from './Component';
import { Component as PublicComponent } from '../index';
import { createVideo } from '@app/scene-animation/video/model';
import { targetAt } from '@app/scene-animation/anchors/targets';
import { findNavigationAnchor } from '@app/scene-animation/video/anchorNavigation';
import source from './Component.tsx?raw';
import { translationChecks, languageCycle } from '@test/translationChecks';
const translations = translationChecks('Video anchor menu', source);
function mockIntersections() {
  const observers: { callback: IntersectionObserverCallback; options?: IntersectionObserverInit; observe: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = [];
  vi.stubGlobal('IntersectionObserver', class {
    observe = vi.fn(); disconnect = vi.fn(); unobserve = vi.fn();
    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) { observers.push({ callback, options, observe: this.observe, disconnect: this.disconnect }); }
  });
  return {
    observers,
    notify(target: Element, visible: boolean) {
      const observer = observers.at(-1)!;
      act(() => observer.callback([{ target, isIntersecting: visible, intersectionRatio: visible ? 0.5 : 0,
        intersectionRect: { top: 100, bottom: 400, left: 0, right: 800, width: visible ? 800 : 0, height: visible ? 300 : 0 },
      } as IntersectionObserverEntry], {} as IntersectionObserver));
    },
  };
}
const items = [{ id: 'video-start', name: 'First', selector: '#section-0' }, { id: 'video-end', name: 'Last', selector: '#section-1' }];
afterEach(() => { cleanup(); Reflect.deleteProperty(document, 'elementsFromPoint'); vi.restoreAllMocks(); });
it('keeps the reached anchor through gaps and ordinary sections until the next anchor', async () => {
  const view = renderWithLanguage(<><Component items={items} />
    <div data-component-scroll-zone data-scene-video-section="true" id="track-0"><div data-component-content-zone><section id="section-0" /></div></div>
    <div data-component-scroll-zone data-scene-video-section="true" id="track-1"><div data-component-content-zone><section id="section-1" /></div></div>
    <section id="ordinary-gap" />
  </>);
  const first = view.target.querySelector('#track-0')!, second = view.target.querySelector('#track-1')!;
  let firstTop = -100, secondTop = 30, lastBottom = 800;
  vi.spyOn(first, 'getBoundingClientRect').mockImplementation(() => ({ top: firstTop, bottom: -10, height: 90 } as DOMRect));
  vi.spyOn(second, 'getBoundingClientRect').mockImplementation(() => ({ top: secondTop, bottom: lastBottom, height: 770 } as DOMRect));
  let hit: Element = view.target.querySelector('#section-1')!;
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [hit] });
  const active = () => view.target.querySelector('[aria-current="location"]')?.getAttribute('data-anchor-id') ?? null;
  fireEvent.scroll(window); await waitFor(() => expect(active()).toBe('video-start'));
  secondTop = 0; fireEvent.scroll(window); await waitFor(() => expect(active()).toBe('video-end'));
  secondTop = 30; fireEvent.scroll(window); await waitFor(() => expect(active()).toBe('video-start'));
  hit = view.target.querySelector('#ordinary-gap')!; fireEvent.scroll(window); await waitFor(() => expect(active()).toBe('video-start'));
  hit = document.body; firstTop = 1; fireEvent.scroll(window); await waitFor(() => expect(active()).toBeNull());
  firstTop = -900; secondTop = -800; lastBottom = -1; fireEvent.scroll(window); await waitFor(() => expect(active()).toBe('video-end'));
});

it('optionally clears an anchor after its entire block leaves the viewport', async () => {
  const view = renderWithLanguage(<><Component items={[{ id: 'one', name: 'One', selector: '#block', resetOnExit: true }]} /><section id="block" /></>);
  const section = view.target.querySelector('#block')!;
  let top = 0, bottom = 400;
  vi.spyOn(section, 'getBoundingClientRect').mockImplementation(() => ({ top, bottom, height: bottom - top } as DOMRect));
  const active = () => view.target.querySelector('[aria-current="location"]')?.getAttribute('data-anchor-id') ?? null;
  fireEvent.scroll(window); await waitFor(() => expect(active()).toBe('one'));
  top = -500; bottom = -1; fireEvent.scroll(window); await waitFor(() => expect(active()).toBeNull());
  top = -200; bottom = 100; fireEvent.scroll(window); await waitFor(() => expect(active()).toBe('one'));
});
it('keeps the menu within the video tracks and restores it when they are released', async () => {
  const view = renderWithLanguage(<><Component items={items} sceneSelector="#scene" /><section id="scene" data-readiness-provider="scene" data-ready="true" />
    <div data-component-scroll-zone data-scene-video-section="true" id="first-track"><div data-component-content-zone><section id="section-0" /></div></div>
    <div data-component-scroll-zone data-scene-video-section="true" id="last-track"><div data-component-content-zone><section id="section-1" /></div></div></>);
  const nav = view.target.querySelector('nav')!;
  const first = view.target.querySelector('#first-track')!, last = view.target.querySelector('#last-track')!;
  Object.defineProperty(nav, 'offsetHeight', { configurable: true, value: 50 });
  let firstTop = 200, lastBottom = 1000;
  vi.spyOn(first, 'getBoundingClientRect').mockImplementation(() => ({ top: firstTop, height: 100 } as DOMRect));
  vi.spyOn(last, 'getBoundingClientRect').mockImplementation(() => ({ bottom: lastBottom, height: 100 } as DOMRect));
  fireEvent.scroll(window);
  await waitFor(() => expect(nav.style.visibility).toBe('hidden'));
  firstTop = 0; fireEvent.scroll(window);
  await waitFor(() => expect(nav.style.visibility).toBe(''));
  lastBottom = 40; fireEvent.scroll(window);
  await waitFor(() => expect(nav.style.translate).toBe('0 -22px'));
  lastBottom = 0; fireEvent.scroll(window);
  await waitFor(() => expect(nav.style.visibility).toBe('hidden'));
  last.removeAttribute('data-scene-video-section');
  await waitFor(() => expect(nav.style.visibility).toBe(''));
});
it.each([Component, PublicComponent])('renders page-configured buttons without a scene and delegates navigation to the video runtime', Implementation => {
  const video = createVideo('/video.mp4', 'Test', 10);
  video.anchors.forEach((a, i) => { a.selector = `#section-${i}`; a.navigation = { selector: `[data-anchor-id="${a.id}"]`, speed: 1200, freezeVideo: false }; });
  const view = renderWithLanguage(<Implementation items={items} id="anchor-menu" />);
  const nav = view.target.querySelector('nav')!;
  expect(nav.id).toBe('anchor-menu'); expect(within(nav).getAllByRole('button')).toHaveLength(2);
  expect(targetAt(within(nav).getAllByRole('button')[1], 'action')).toBeDefined();
  const listener = vi.fn((event: MouseEvent) => expect(findNavigationAnchor(event, video.anchors)?.id).toBe('video-end'));
  window.addEventListener('click', listener);
  try { fireEvent.click(within(nav).getAllByRole('button')[1]); expect(listener).toHaveBeenCalledOnce(); }
  finally { window.removeEventListener('click', listener); }
  expect(within(nav).getAllByRole('button')[1]).toBeEnabled();
});
it('updates configuration and cleans up listeners when unmounted', async () => {
  const view = renderWithLanguage(<><Component items={[{ id: 'one', name: 'One', selector: '#one' }]} /><section id="one" /></>);
  const nav = view.target.querySelector('nav')!;
  await waitFor(() => expect(nav.querySelector('[aria-current]')).toHaveAttribute('data-anchor-id', 'one'));
  const section = view.target.querySelector('#one')!;
  section.removeAttribute('id');
  await waitFor(() => expect(nav.querySelector('[aria-current]')).toBeNull());
  view.unmount(); fireEvent.scroll(window); fireEvent.resize(window);
});

it('labels navigation in all supported languages', async () => {
  const view = renderWithLanguage(<Component />);
  await languageCycle(view, lang => translations.role(view.target, lang, 'SceneNavMenu.navigation', 'navigation'));
});

it('only permits anchor activation when pageIsReady is true', () => {
  let ready: (value: boolean) => void = () => {};
  function Page() {
    const [pageIsReady, setReady] = useState(false); ready = setReady;
    return <Component items={items} pageIsReady={pageIsReady} />;
  }
  const view = renderWithLanguage(<Page />);
  const button = within(view.target).getAllByRole('button')[0];
  expect(button).toBeDisabled();
  act(() => ready(true)); expect(button).toBeEnabled();
  act(() => ready(false)); expect(button).toBeDisabled();
});

it('switches when each section reaches the top and retains the previous one before then', async () => {
  const view = renderWithLanguage(<><Component items={items} /><section id="section-0" /><section id="section-1" /></>);
  let firstTop = -100, secondTop = 30;
  vi.spyOn(view.target.querySelector('#section-0')!, 'getBoundingClientRect').mockImplementation(() => ({ top: firstTop, bottom: firstTop + 90 } as DOMRect));
  vi.spyOn(view.target.querySelector('#section-1')!, 'getBoundingClientRect').mockImplementation(() => ({ top: secondTop, bottom: secondTop + 100 } as DOMRect));
  const selected = () => view.target.querySelector('[aria-current="location"]')?.getAttribute('data-anchor-id') ?? null;
  fireEvent.scroll(window); await waitFor(() => expect(selected()).toBe('video-start'));
  secondTop = -1; fireEvent.scroll(window); await waitFor(() => expect(selected()).toBe('video-end'));
  secondTop = 10; fireEvent.scroll(window); await waitFor(() => expect(selected()).toBe('video-start'));
  firstTop = 1; fireEvent.scroll(window); await waitFor(() => expect(selected()).toBeNull());
});

it('caches selector resolution, adjusts the observer for the menu and cleans up subscriptions', async () => {
  const intersections = mockIntersections();
  const view = renderWithLanguage(<><Component items={items} /><section id="section-0" /><section id="section-1" /></>);
  const nav = view.target.querySelector('nav')!;
  vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue({ bottom: 80 } as DOMRect);
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [view.target.querySelector('#section-0')!] });
  fireEvent.resize(window);
  await waitFor(() => expect(intersections.observers.at(-1)?.options?.rootMargin).toBe('-81px 0px 0px 0px'));
  expect(intersections.observers.at(-1)!.observe).toHaveBeenCalledWith(view.target.querySelector('#section-0'));
  const query = vi.spyOn(document, 'querySelectorAll');
  fireEvent.scroll(window);
  await new Promise(resolve => setTimeout(resolve, 40));
  expect(query).not.toHaveBeenCalled();
  const observer = intersections.observers.at(-1)!;
  view.unmount(); expect(observer.disconnect).toHaveBeenCalledOnce();
});

it('does not reset an anchor when its section exits unless requested', async () => {
  const view = renderWithLanguage(<><Component items={[{ id: 'one', name: 'One', selector: '#one' }]} /><section id="one" /></>);
  let top = 1, bottom = 100;
  vi.spyOn(view.target.querySelector('#one')!, 'getBoundingClientRect').mockImplementation(() => ({ top, bottom } as DOMRect));
  fireEvent.scroll(window); await waitFor(() => expect(view.target.querySelector('[aria-current]')).toBeNull());
  top = 0; fireEvent.scroll(window); await waitFor(() => expect(view.target.querySelector('[aria-current]')).not.toBeNull());
  top = -200; bottom = -1; fireEvent.scroll(window); await waitFor(() => expect(view.target.querySelector('[aria-current]')).not.toBeNull());
});
