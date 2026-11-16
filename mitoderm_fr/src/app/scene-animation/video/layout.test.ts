import { mockVideoFrameRects, addComponentZoneFixtures } from '@test/mockVideoFrameRects';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { controlVideoLayout } from './layout';
import { timeAtDistance, createVideo, type SceneVideo } from './model';

beforeEach(mockVideoFrameRects);
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function setup() {
  document.body.innerHTML = '<div id="story"><div id="sections"><section id="a" style="height:70px; margin-top:10px!important"></section><section id="b"></section><section id="c"></section></div></div>';
  addComponentZoneFixtures();
  const config: SceneVideo = { ...createVideo('/test.mp4', 'Test', 10), wrapper: '#story', anchors: [
    { id: 'a', name: 'A', time: 0, selector: '#a', hold: 100 }, { id: 'b', name: 'B', time: 2, selector: '#b', hold: 0 }, { id: 'c', name: 'C', time: 10, selector: '#c', hold: 0 },
  ] };
  return { config, blocks: ['a', 'b', 'c'].map(id => document.getElementById(id)!) };
}

it.each([400, 800, 2000])('maps local video progress to the full scroll range of %i px content', (contentHeight) => {
  const { config, blocks } = setup();
  const layout = controlVideoLayout(config, vi.fn());
  const first = blocks[0].parentElement!, content = blocks[1].parentElement!;
  Object.defineProperties(first, { clientHeight: { value: 700 }, scrollHeight: { value: 1000 } });
  Object.defineProperties(content, { clientHeight: { value: 800 }, scrollHeight: { value: contentHeight } });
  const range = Math.max(0, contentHeight - 800);
  vi.stubGlobal('innerHeight', 800);
  try {
    // The second interval is 2–10 s: 6 s means 50%, not 60% of this content.
    for (const [time, progress] of [[0, 0], [2, 0], [6, .5], [10, 1], [12, 1], [4, .25], [1, 0]]) {
      layout.syncContent(time);
      expect(content.scrollTop).toBe(Math.min(range, Math.max(800, contentHeight) * progress));
      expect(first.scrollTop).toBe(Math.min(200, Math.max(0, time / 2) * 1000));
    }
    expect(blocks[1].style.height).toBe('');
  } finally { layout.dispose(); }
});

it('retains decoded progress when the viewport or content height changes', () => {
  const { config, blocks } = setup();
  const layout = controlVideoLayout(config, vi.fn());
  const viewport = blocks[1].parentElement!;
  let windowHeight = 800, contentHeight = 2000;
  Object.defineProperties(viewport, {
    clientHeight: { get: () => windowHeight }, scrollHeight: { get: () => contentHeight },
  });
  [0, 700, 3100].forEach((top, i) => vi.spyOn(blocks[i], 'getBoundingClientRect').mockReturnValue({ top } as DOMRect));
  try {
    layout.syncContent(6);
    expect(viewport.scrollTop).toBe(1000);
    windowHeight = 500; vi.stubGlobal('innerHeight', windowHeight);
    layout.refresh(); expect(viewport.scrollTop).toBe(1000);
    contentHeight = 3000;
    layout.refresh(); expect(viewport.scrollTop).toBe(1500);
    contentHeight = 300;
    layout.refresh(); expect(viewport.scrollTop).toBe(0);
  } finally { layout.dispose(); }
});
it('owns inline heights, updates terminal viewport space and restores original values and priorities', () => {
  const { config, blocks } = setup(); const layout = controlVideoLayout(config, vi.fn());
  expect(blocks[0].style.height).toBe('70px'); expect(blocks[1].style.height).toBe('');
  expect(layout.tracks[0].style.height).toBe('700px');
  expect(layout.tracks[1].style.height).toBe('2400px');
  expect(layout.tracks[2].style.height).toBe(`${window.innerHeight}px`);
  [0, 700, 3100].forEach((top, i) => vi.spyOn(blocks[i], 'getBoundingClientRect').mockReturnValue({ top: top - 300 } as DOMRect));
  expect(layout.distance()).toBe(300); expect(layout.refresh()).toBe('');
  vi.stubGlobal('innerHeight', 500); layout.refresh(); expect(layout.tracks[2].style.height).toBe('500px');
  expect(() => controlVideoLayout(config, vi.fn())).toThrow('другим видео');
  layout.dispose(); expect(blocks[0].style.height).toBe('70px'); expect(blocks[0].style.marginTop).toBe('10px');
  expect(blocks[0].style.getPropertyPriority('margin-top')).toBe('important'); expect(blocks[1].getAttribute('style')).toBeNull();
  controlVideoLayout(config, vi.fn()).dispose();
});
it('rejects missing, ambiguous and nested sections before changing any styles', () => {
  const { config, blocks } = setup();
  for (const selector of ['#missing', 'section', '#sections']) {
    const invalid = structuredClone(config); invalid.anchors[1].selector = selector;
    expect(() => controlVideoLayout(invalid, vi.fn())).toThrow(); expect(blocks[0].style.height).toBe('70px');
  }
});
it('uses an explicit scroll container and maps padded wrappers to the exact anchor times in both directions', () => {
  const { config, blocks } = setup();
  const story = document.getElementById('story')!;
  story.style.overflowY = 'auto'; Object.defineProperty(story, 'clientHeight', { value: 450 });
  blocks.forEach(element => { const block = element.closest('[data-component-scroll-zone]')!; const wrapper = document.createElement('div'); block.replaceWith(wrapper); wrapper.append(block); });
  config.scrollContainer = '#story';
  let offset = 0;
  vi.spyOn(story, 'getBoundingClientRect').mockReturnValue({ top: 100 } as DOMRect);
  [0, 800, 3400].forEach((top, i) => vi.spyOn(blocks[i], 'getBoundingClientRect').mockImplementation(() => ({ top: 100 + top - offset } as DOMRect)));
  const layout = controlVideoLayout(config, vi.fn());
  expect(layout.scrollport).toBe(story);
  expect(blocks[0].style.height).toBe('70px'); expect(blocks[1].style.height).toBe('');
  expect(layout.tracks[0].style.height).toBe('700px');
  expect(layout.tracks[1].style.height).toBe('2400px');
  expect(layout.tracks[2].style.height).toBe('450px');
  expect(layout.refresh()).toContain('отступ');
  for (const [distance, time] of [[0, 0], [800, 2], [2100, 6], [3400, 10], [2100, 6], [800, 2]]) {
    offset = distance; expect(timeAtDistance(config, layout.distance())).toBeCloseTo(time);
  }
  layout.dispose(); expect(blocks[0].style.height).toBe('70px');
});
it('rejects a wrong scroll selector, independent scrollports and reversed anchors without changing styles', () => {
  const { config, blocks } = setup();
  for (const scrollContainer of ['#missing', 'section', '#a']) {
    expect(() => controlVideoLayout({ ...config, scrollContainer }, vi.fn())).toThrow();
    expect(blocks[0].style.height).toBe('70px');
  }
  expect(() => controlVideoLayout({ ...config, anchors: [...config.anchors].reverse() }, vi.fn())).toThrow('порядке');
  const nested = document.createElement('div'); nested.style.overflowY = 'auto'; blocks[1].replaceWith(nested); nested.append(blocks[1]);
  expect(() => controlVideoLayout(config, vi.fn())).toThrow('прокрутки');
  expect(() => controlVideoLayout({ ...config, scrollContainer: 'html' }, vi.fn())).toThrow('прокрутки');
  expect(blocks[0].style.height).toBe('70px');
});
it('accepts page selectors and ordinary wrappers without requiring overflow', () => {
  const { config } = setup();
  for (const scrollContainer of ['html', 'body', '#story', '#sections']) {
    const layout = controlVideoLayout({ ...config, scrollContainer }, vi.fn());
    expect(layout.scrollport).toBeNull(); layout.dispose();
  }
  expect(document.getElementById('story')!.style.overflowY).toBe('');
});

it('resolves a root wrapper to the shared inner or outer scroller and reports hidden overflow', () => {
  const { config, blocks } = setup();
  const root = document.getElementById('story')!; root.id = 'root'; config.wrapper = '#root';
  const sections = document.getElementById('sections')!; sections.style.overflowY = 'auto';
  let layout = controlVideoLayout({ ...config, scrollContainer: '#root' }, vi.fn());
  expect(layout.scrollport).toBe(sections); layout.dispose();
  sections.style.overflowY = '';
  const outer = document.createElement('div'); outer.style.overflowY = 'auto'; root.replaceWith(outer); outer.append(root);
  layout = controlVideoLayout({ ...config, scrollContainer: '#root' }, vi.fn());
  expect(layout.scrollport).toBe(outer); layout.dispose();
  root.style.overflowY = 'hidden';
  expect(() => controlVideoLayout({ ...config, scrollContainer: '#root' }, vi.fn())).toThrow('hidden');
  expect(blocks[0].style.height).toBe('70px');
});
it('applies each anchor stacking index above the video and restores original styles', () => {
  const { config, blocks } = setup(); config.anchors[1].zIndex = 5;
  blocks[1].style.zIndex = '2';
  const layout = controlVideoLayout(config, vi.fn());
  expect(layout.tracks[0].style.position).toBe('relative'); expect(layout.tracks[0].style.zIndex).toBe('0');
  expect(layout.tracks[1].style.zIndex).toBe('5'); expect(blocks[1].style.zIndex).toBe('2');
  layout.dispose(); expect(blocks[0].style.position).toBe(''); expect(blocks[1].style.zIndex).toBe('2');
});

it('passes outgoing limits through measured anchor positions and legacy holds', () => {
  const { config, blocks } = setup();
  config.anchors[0].maxScrollVideoRate = .5; config.anchors[1].maxScrollVideoRate = null;
  config.anchors[0].resetScrollOnEnter = true; config.anchors[0].accumulateScroll = false;
  [0, 700, 3100].forEach((top, i) => vi.spyOn(blocks[i], 'getBoundingClientRect').mockReturnValue({ top } as DOMRect));
  const layout = controlVideoLayout(config, vi.fn());
  expect(layout.scrollDriver.route()).toEqual([
    { scroll: 0, time: 0, maxRate: .5, resetOnEnter: true, accumulate: false }, { scroll: 100, time: 0, maxRate: .5, accumulate: false },
    { scroll: 700, time: 2, maxRate: null }, { scroll: 3100, time: 10, maxRate: undefined, resetOnEnter: true },
  ]);
  layout.dispose();
});
