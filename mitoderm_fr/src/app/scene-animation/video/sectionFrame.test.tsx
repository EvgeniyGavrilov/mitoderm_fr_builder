import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ComponentScrollZones } from '@app/component-layout/ComponentLayout';
import { createSectionFrame } from './sectionFrame';
import { ComponentAnchors } from '../anchors/ComponentAnchors';

afterEach(() => { cleanup(); document.body.innerHTML = ''; });
it.each([300, 0])('disables native content scrolling for distance=%i without swallowing page input', (distance) => {
  render(<ComponentScrollZones><section id="content" /></ComponentScrollZones>);
  const section = document.getElementById('content')!, viewport = section.parentElement!;
  viewport.style.overflowY = 'auto';
  const frame = createSectionFrame(section, vi.fn());
  const wheel = vi.fn(); window.addEventListener('wheel', wheel);
  try {
    frame.resize(distance, 800, 0);
    expect(viewport.style.overflowY).toBe('hidden');
    const event = new WheelEvent('wheel', { deltaY: 200, bubbles: true, cancelable: true });
    section.dispatchEvent(event);
    expect(wheel).toHaveBeenCalledOnce(); expect(event.defaultPrevented).toBe(false);
    Object.defineProperties(viewport, { clientHeight: { value: 800 }, scrollHeight: { value: 2400 } });
    frame.place(800, 0, 0, 800); expect(viewport.scrollTop).toBe(800);
  } finally { window.removeEventListener('wheel', wheel); frame.dispose(); }
  expect(viewport.style.overflowY).toBe('auto');
});

it('reserves terminal text height before the footer and updates it when the content changes', () => {
  render(<ComponentScrollZones><section id="terminal" /></ComponentScrollZones>);
  const frame = createSectionFrame(document.getElementById('terminal')!, vi.fn());
  let contentHeight = 2400;
  Object.defineProperty(frame.viewport, 'scrollHeight', { get: () => contentHeight });
  frame.resize(0, 800, 0);
  expect(frame.track.style.height).toBe('2400px');
  expect(frame.viewport.style.height).toBe('800px');
  contentHeight = 3200; frame.resize(0, 500, 0);
  expect(frame.track.style.height).toBe('3200px');
  contentHeight = 200; frame.resize(0, 500, 0);
  expect(frame.track.style.height).toBe('500px');
  frame.dispose(); expect(frame.track.style.height).toBe('');
});

it('rejects a transformed containing block before leasing or modifying React zones', () => {
  render(<div style={{ transform: 'translateZ(0)' }}><ComponentScrollZones><section id="transformed" /></ComponentScrollZones></div>);
  const section = document.getElementById('transformed')!;
  expect(() => createSectionFrame(section, vi.fn())).toThrow('Родитель контента видео');
  expect(section.parentElement!.style.display).toBe('contents');
  expect(document.querySelector('[data-scene-video-window]')).toBeNull();
  section.parentElement!.parentElement!.parentElement!.style.transform = 'none';
  const frame = createSectionFrame(section, vi.fn());
  expect(frame.viewport.style.position).toBe('fixed');
  frame.dispose(); expect(frame.viewport.style.position).toBe('');
});
it('preserves React content on reorder and releases the layout on unmount', () => {
  function View({ show = true, reverse = false }) {
    const a = <ComponentScrollZones key="a"><section id="a"><input defaultValue="draft" /></section></ComponentScrollZones>, b = <section key="b" id="b" />;
    return <main>{show ? reverse ? [b, a] : [a, b] : b}</main>;
  }
  const view = render(<View />), element = document.getElementById('a')!;
  const frame = createSectionFrame(element, vi.fn());
  frame.resize(2000, 800, 2);
  expect(frame.track.style.height).toBe('2000px'); expect(frame.track.style.marginBottom).toBe('0px');
  expect(frame.viewport).toContainElement(element); expect(element.style.height).toBe('');
  Object.defineProperties(frame.viewport, { clientHeight: { value: 800 }, scrollHeight: { value: 1200 } });
  frame.place(200, 0, 0, 800); expect(frame.viewport.scrollTop).toBe(200);
  frame.place(400, -400, 0, 800); expect(frame.viewport.scrollTop).toBe(400);
  frame.place(0, 0, 0, 800); expect(frame.viewport.scrollTop).toBe(0);
  view.rerender(<View reverse />);
  expect(frame.valid).toBe(true);
  expect(document.getElementById('a')).toBe(element); expect(element.querySelector('input')!.value).toBe('draft');
  frame.dispose();
  const next = createSectionFrame(element, vi.fn());
  expect(() => view.rerender(<View show={false} />)).not.toThrow();
  expect(document.querySelector('[data-scene-video-section]')).toBeNull(); next.dispose();
});
it('rejects missing zones and overlapping ownership without changing the existing content', () => {
  const view = render(<main><ComponentScrollZones><section id="a" /><section id="b" /></ComponentScrollZones><section id="plain" /></main>);
  const first = createSectionFrame(document.getElementById('a')!, vi.fn());
  expect(() => createSectionFrame(document.getElementById('b')!, vi.fn())).toThrow('другим видео');
  expect(() => createSectionFrame(document.getElementById('plain')!, vi.fn())).toThrow('корень компонента');
  expect(view.container.querySelectorAll('[data-component-scroll-zone]')).toHaveLength(1);
  first.dispose();
  createSectionFrame(document.getElementById('b')!, vi.fn()).dispose();
});
it('keeps stable component anchor tokens on the original element while activating and releasing permanent zones', async () => {
  const view = render(<ComponentAnchors componentId="Text"><ComponentScrollZones><section id="text">Hello</section></ComponentScrollZones></ComponentAnchors>);
  const element = document.getElementById('text')!, token = element.getAttribute('data-scene-node');
  const frame = createSectionFrame(element, vi.fn());
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(element.getAttribute('data-scene-node')).toBe(token);
  expect(frame.track.hasAttribute('data-scene-node')).toBe(false);
  frame.dispose(); await new Promise(resolve => setTimeout(resolve, 0));
  expect(element.getAttribute('data-scene-node')).toBe(token);
  expect(element.parentElement).toBe(frame.viewport);
  expect(frame.track.style.display).toBe('contents');
});
it('restores neutral zones without changing DOM parents or their native methods', () => {
  render(<main><ComponentScrollZones><section id="a">Short content</section></ComponentScrollZones></main>);
  const element = document.getElementById('a')!, parent = element.parentElement!, remove = parent.removeChild;
  const frame = createSectionFrame(element, vi.fn());
  frame.resize(2000, 800, 0); frame.place(0, -400, 0, 800);
  expect(frame.viewport.scrollTop).toBe(0);
  expect(parent.removeChild).toBe(remove);
  frame.dispose(); frame.dispose();
  expect(frame.track.style.height).toBe('');
  expect(frame.track.style.display).toBe('contents');
  expect(frame.viewport.style.display).toBe('contents');
  expect(element.parentElement).toBe(parent); expect(parent.removeChild).toBe(remove);
  expect(document.querySelector('[data-scene-video-section]')).toBeNull();
});

it('keeps a full viewport throughout a short scroll interval and releases styles on cleanup', () => {
  render(<ComponentScrollZones><section id="short" /></ComponentScrollZones>);
  const frame = createSectionFrame(document.getElementById('short')!, vi.fn());
  frame.resize(300, 800, 0);
  expect(frame.track.style.height).toBe('300px');
  expect(frame.viewport.style.height).toBe('800px');
  expect(frame.viewport.style.maxHeight).toBe('800px');
  expect(frame.viewport.style.marginBottom).toBe('0px');
  expect(frame.track.style.marginBottom).toBe('0px');
  frame.resize(300, 200, 0);
  expect(frame.track.style.height).toBe('300px'); expect(frame.viewport.style.height).toBe('200px');
  expect(frame.viewport.style.marginBottom).toBe('0px');
  frame.place(0, 800, 0, 800); expect(frame.viewport.style.opacity).toBe(''); expect(frame.viewport.inert).toBe(true);
  frame.place(0, 0, 0, 800); expect(frame.viewport.style.opacity).toBe('');
  frame.resize(0, 500, 0);
  expect(frame.track.style.height).toBe('500px'); expect(frame.viewport.style.height).toBe('500px');
  expect(frame.viewport.style.overflowY).toBe('hidden'); expect(frame.viewport.style.marginBottom).toBe('0px');
  frame.place(0, 800, 0, 800); frame.dispose();
  expect(frame.viewport.style.opacity).toBe(''); expect(frame.viewport.style.marginBottom).toBe('');
  expect(frame.viewport.inert).not.toBe(true);
});

it('restores pre-existing progress metadata when releasing the component zone', () => {
  render(<ComponentScrollZones><section id="progress" /></ComponentScrollZones>);
  const section = document.getElementById('progress')!, zone = section.parentElement!;
  zone.dataset.sceneAnchorState = 'original'; zone.dataset.sceneContentMode = 'original';
  zone.style.setProperty('--scene-anchor-progress', '.25');
  const frame = createSectionFrame(section, vi.fn());
  frame.publishProgress(.8, 'active', 'switch');
  expect(zone.style.getPropertyValue('--scene-anchor-progress')).toBe('0.8');
  expect(section.style.opacity).toBe(''); expect(zone.style.opacity).toBe('');
  frame.dispose(); frame.publishProgress(.9, 'after', 'continuous');
  expect(zone.dataset.sceneAnchorState).toBe('original');
  expect(zone.dataset.sceneContentMode).toBe('original');
  expect(zone.style.getPropertyValue('--scene-anchor-progress')).toBe('.25');
});
