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
  await languageCycle(view, lang => translations.role(view.target, lang, 'component_50ee606f21c8d9e43d9c08030e04e4c9.navigation', 'navigation'));
});
