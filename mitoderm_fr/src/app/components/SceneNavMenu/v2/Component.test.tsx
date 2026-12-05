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
it('updates the reserved menu height when its layout changes', async () => {
  const view = renderWithLanguage(<Component items={items} />);
  const nav = view.target.querySelector('nav')!;
  vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue({ bottom: 120, height: 56 } as DOMRect);
  fireEvent.resize(window);
  await waitFor(() => expect(nav.style.getPropertyValue('--anchor-menu-height')).toBe('56px'));
});
it('clears the active button over unassigned sections and reacts to reversed and programmatic scrolling', async () => {
  const view = renderWithLanguage(<><Component items={items} /><section id="section-0" /><section id="ordinary" /><section id="section-1" /></>);
  const nav = view.target.querySelector('nav')!;
  let element = view.target.querySelector('#section-0')!;
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: vi.fn(() => [element]) });
  for (const [selector, expected] of [['#section-0', 'video-start'], ['#ordinary', null], ['#section-1', 'video-end'], ['#section-0', 'video-start']] as const) {
    element = view.target.querySelector(selector)!; fireEvent.scroll(window);
    await waitFor(() => expect(nav.querySelector('[aria-current="location"]')?.getAttribute('data-anchor-id') ?? null).toBe(expected));
  }
  view.unmount(); Reflect.deleteProperty(document, 'elementsFromPoint');
});

it('tracks changed page configuration and layout without scene events, and cleans up on unmount', async () => {
  const hitTest = vi.fn(() => [document.querySelector('#content')!]);
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: hitTest });
  const renderPage = (selector: string) => <><Component items={[{ id: 'content', name: 'Page section', selector }]} headerSelector="#page-header" /><header id="page-header" /><section id="content" className="duplicate" /><section className="duplicate" /></>;
  let changeSelector: (selector: string) => void = () => {};
  function PageConfiguration() {
    const [selector, setSelector] = useState('#missing');
    changeSelector = setSelector;
    return renderPage(selector);
  }
  const view = renderWithLanguage(<PageConfiguration />);
  const nav = view.target.querySelector('nav')!;
  const header = view.target.querySelector('#page-header')!;
  vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ bottom: 64 } as DOMRect);
  for (const selector of ['[', '.duplicate', '#content']) {
    act(() => changeSelector(selector));
    await waitFor(() => expect(nav.querySelector('[aria-current]') !== null).toBe(selector === '#content'));
  }
  expect(nav.style.getPropertyValue('--anchor-menu-top')).toBe('64px');
  // A clipped or transformed window can change visibility without a scroll event.
  hitTest.mockReturnValue([header]);
  view.target.querySelector('#content')!.setAttribute('style', 'transform: translateY(-100px)');
  await waitFor(() => expect(nav.querySelector('[aria-current]')).toBeNull());
  view.unmount();
  hitTest.mockClear();
  fireEvent.scroll(window); fireEvent.resize(window);
  await new Promise(resolve => setTimeout(resolve, 40));
  expect(hitTest).not.toHaveBeenCalled();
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

it('keeps the anchor active over its empty content window and scroll zone during transitions', async () => {
  const view = renderWithLanguage(<><Component items={items} />
    <div data-component-scroll-zone="" id="track-0"><div data-component-content-zone="" id="window-0"><section id="section-0" /></div></div>
    <div data-component-scroll-zone="" id="track-1"><div data-component-content-zone="" id="window-1"><section id="section-1" /></div></div>
    <div data-component-scroll-zone="" id="ordinary-track"><div data-component-content-zone="" id="ordinary-window"><section id="ordinary" /></div></div>
  </>);
  const hitTest = vi.fn();
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: hitTest });
  const selected = () => view.target.querySelector('[aria-current="location"]')?.getAttribute('data-anchor-id') ?? null;
  for (const [selector, expected] of [
    ['#section-0', 'video-start'], ['#window-0', 'video-start'], ['#track-0', 'video-start'],
    ['#window-1', 'video-end'], ['#section-1', 'video-end'], ['#window-0', 'video-start'],
    ['#ordinary-window', null], ['#ordinary-track', null],
  ] as const) {
    hitTest.mockReturnValue([view.target.querySelector(selector)!]); fireEvent.scroll(window);
    await waitFor(() => expect(selected()).toBe(expected));
  }
});

it('uses browser intersections at a boundary gap without looking through ordinary content', async () => {
  const intersections = mockIntersections();
  const view = renderWithLanguage(<><Component items={items} /><section id="section-0" /><section id="ordinary" /><section id="section-1" /></>);
  const section = view.target.querySelector('#section-1')!;

  const hitTest = vi.fn(() => [document.body]);
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: hitTest });
  const selected = () => view.target.querySelector('[aria-current="location"]')?.getAttribute('data-anchor-id') ?? null;
  intersections.notify(section, true);
  await waitFor(() => expect(selected()).toBe('video-end'));
  hitTest.mockReturnValue([view.target.querySelector('#ordinary')! as HTMLElement]);
  fireEvent.scroll(window);
  await waitFor(() => expect(selected()).toBeNull());
  intersections.notify(section, false);
  hitTest.mockReturnValue([document.body]); fireEvent.scroll(window);
  await waitFor(() => expect(selected()).toBeNull());
});

it('activates an intersecting anchor only when its top reaches the viewport boundary', async () => {
  const intersections = mockIntersections();
  const view = renderWithLanguage(<><Component items={items} /><section id="section-0" /><section id="section-1" /></>);
  const nav = view.target.querySelector('nav')!;
  const section = view.target.querySelector('#section-1')!;
  vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue({ bottom: 80 } as DOMRect);
  let top = 600;
  vi.spyOn(section, 'getBoundingClientRect').mockImplementation(() => ({ top } as DOMRect));
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [document.body] });
  const selected = () => nav.querySelector('[aria-current="location"]')?.getAttribute('data-anchor-id') ?? null;
  fireEvent.resize(window);
  await waitFor(() => expect(intersections.observers.at(-1)?.options?.rootMargin).toBe('-81px 0px 0px 0px'));
  intersections.notify(section, true);
  await new Promise(resolve => setTimeout(resolve, 40));
  expect(selected()).toBeNull();
  top = 0;
  fireEvent.scroll(window);
  await waitFor(() => expect(selected()).toBe('video-end'));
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

it('retains an intersecting anchor in a gap and hands off when it exits in either direction', async () => {
  const intersections = mockIntersections();
  const view = renderWithLanguage(<><Component items={items} /><section id="section-0" /><section id="section-1" /></>);
  const first = view.target.querySelector('#section-0')!, last = view.target.querySelector('#section-1')!;
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [document.body] });
  const selected = () => view.target.querySelector('[aria-current="location"]')?.getAttribute('data-anchor-id') ?? null;
  intersections.notify(first, true);
  await waitFor(() => expect(selected()).toBe('video-start'));
  intersections.notify(last, true);
  await new Promise(resolve => setTimeout(resolve, 40));
  expect(selected()).toBe('video-start');
  intersections.notify(first, false);
  await waitFor(() => expect(selected()).toBe('video-end'));
  intersections.notify(first, true); intersections.notify(last, false);
  await waitFor(() => expect(selected()).toBe('video-start'));
  intersections.notify(first, false);
  await waitFor(() => expect(selected()).toBeNull());
});

it('uses shared and per-item scene metadata independently and follows DOM changes', async () => {
  const configured = [
    { id: 'one', name: 'One', selector: '#section-0' },
    { id: 'two', name: 'Two', selector: '#section-1', sceneSelector: '#scene-b' },
    { id: 'free', name: 'Free', selector: '', sceneSelector: '' },
  ];
  const view = renderWithLanguage(<><Component items={configured} sceneSelector="#scene-a" />
    <section id="scene-a" data-readiness-provider="scene" data-ready="false" />
    <section id="scene-b" data-readiness-provider="scene" data-ready="true" /></>);
  const button = (id: string) => view.target.querySelector(`[data-anchor-id="${id}"]`)!;
  expect(button('one')).toBeDisabled(); expect(button('one')).toHaveAttribute('data-scene-readiness', 'pending');
  expect(button('two')).toBeEnabled(); expect(button('free')).toBeEnabled();
  expect(button('free')).toHaveAttribute('data-scene-readiness', 'not-required');
  act(() => document.querySelector('#scene-a')!.setAttribute('data-ready', 'true'));
  await waitFor(() => expect(button('one')).toBeEnabled());
  act(() => document.querySelector('#scene-b')!.remove());
  await waitFor(() => expect(button('two')).toHaveAttribute('data-scene-readiness', 'missing'));
  expect(button('two')).toBeDisabled(); expect(button('free')).toBeEnabled();
});
