import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ComponentScrollZones } from '@app/component-layout/ComponentLayout';
import { createSectionFrame } from './sectionFrame';
import { ComponentAnchors } from '../anchors/ComponentAnchors';

afterEach(() => { cleanup(); document.body.innerHTML = ''; });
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
  frame.progress(.5); expect(frame.viewport.scrollTop).toBe(200);
  frame.progress(1); expect(frame.viewport.scrollTop).toBe(400);
  frame.progress(0); expect(frame.viewport.scrollTop).toBe(0);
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
  frame.resize(2000, 800, 0); frame.progress(.5);
  expect(frame.viewport.scrollTop).toBe(0);
  expect(parent.removeChild).toBe(remove);
  frame.dispose(); frame.dispose();
  expect(frame.track.style.height).toBe('');
  expect(frame.track.style.display).toBe('contents');
  expect(frame.viewport.style.display).toBe('contents');
  expect(element.parentElement).toBe(parent); expect(parent.removeChild).toBe(remove);
  expect(document.querySelector('[data-scene-video-section]')).toBeNull();
});

it('keeps short content windows within their scroll zones and recalculates them on resize', () => {
  render(<ComponentScrollZones><section id="short" /></ComponentScrollZones>);
  const frame = createSectionFrame(document.getElementById('short')!, vi.fn());
  frame.resize(300, 800, 0);
  expect(frame.track.style.height).toBe('300px');
  expect(frame.viewport.style.height).toBe('300px');
  expect(frame.viewport.style.maxHeight).toBe('300px');
  expect(frame.track.style.marginBottom).toBe('0px');
  frame.resize(300, 200, 0);
  expect(frame.track.style.height).toBe('300px'); expect(frame.viewport.style.height).toBe('200px');
  frame.resize(0, 500, 0);
  expect(frame.track.style.height).toBe('500px'); expect(frame.viewport.style.height).toBe('500px');
  expect(frame.viewport.style.overflowY).toBe('auto'); frame.dispose();
});
