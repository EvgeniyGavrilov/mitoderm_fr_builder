import { mockVideoFrameRects, addComponentZoneFixtures } from '@test/mockVideoFrameRects';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { controlVideoLayout } from './layout';
import { timeAtDistance, createVideo, type SceneVideo } from './model';
import { limitScrollStep } from './scrollLimit';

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

it('smooths a shared content offset and stops requesting frames when it reaches the decoded position', () => {
  const { config, blocks } = setup();
  vi.stubGlobal('innerHeight', 800);
  const layout = controlVideoLayout(config, vi.fn());
  blocks.forEach((block, i) => {
    vi.spyOn(block, 'getBoundingClientRect').mockReturnValue({ top: [0, 700, 3100][i] } as DOMRect);
    Object.defineProperties(block.parentElement!, { scrollHeight: { value: 2400 }, clientHeight: { value: 800 } });
  });
  try {
    layout.syncContent(2);
    const viewport = blocks[1].parentElement!;
    expect(layout.syncContent(6, 16, 160)).toBe(true);
    expect(viewport.scrollTop).toBeGreaterThan(0); expect(viewport.scrollTop).toBeLessThan(1200);
    expect(layout.syncContent(undefined, 2000, 160)).toBe(false);
    expect(viewport.scrollTop).toBe(1200);
    expect(layout.syncContent(2, 16, 160)).toBe(true);
    expect(viewport.scrollTop).toBeGreaterThan(0); expect(viewport.scrollTop).toBeLessThan(1200);
    layout.refresh(); expect(viewport.scrollTop).toBe(0);
  } finally { layout.dispose(); }
});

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
it('keeps video and anchor geometry on a fixed viewport height', () => {
  const { config, blocks } = setup();
  vi.stubGlobal('innerHeight', 800);
  const layout = controlVideoLayout(config, vi.fn(), undefined, undefined, 800);
  [0, 700, 3100].forEach((top, i) => vi.spyOn(blocks[i], 'getBoundingClientRect').mockReturnValue({ top } as DOMRect));
  try {
    expect(layout.tracks[2].style.height).toBe('800px');
    vi.stubGlobal('innerHeight', 500); layout.refresh();
    expect(layout.tracks[2].style.height).toBe('800px');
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

it('switches pinned content at anchors without carrying smoothing into the next or previous section', () => {
  const { config, blocks } = setup(); config.contentMode = 'switch';
  vi.stubGlobal('innerHeight', 800);
  const layout = controlVideoLayout(config, vi.fn());
  const windows = blocks.map(block => block.parentElement!);
  blocks.forEach((block, i) => {
    vi.spyOn(block, 'getBoundingClientRect').mockReturnValue({ top: [0, 700, 3100][i] } as DOMRect);
    Object.defineProperty(windows[i], 'scrollHeight', { value: 2400 });
  });
  try {
    layout.syncContent(1);
    expect(windows[0].scrollTop).toBe(800);
    expect(windows[0].style.transform).toBe('translateY(0px)');
    expect(windows[1].inert).toBe(true);
    expect(layout.syncContent(1.9, 16, 160)).toBe(true);
    expect(layout.syncContent(2, 16, 160)).toBe(false);
    expect(windows[0].inert).toBe(true);
    expect(windows[1].inert).toBeFalsy();
    expect(windows[1].scrollTop).toBe(0);
    expect(windows[1].style.transform).toBe('translateY(0px)');
    layout.syncContent(6);
    expect(windows[1].scrollTop).toBe(800);
    layout.syncContent(1, 16, 160);
    expect(windows[0].scrollTop).toBe(800);
    expect(windows[1].inert).toBe(true);
    vi.stubGlobal('innerHeight', 500); layout.refresh();
    expect(windows[0].scrollTop).toBe(950);
  } finally { layout.dispose(); }
  expect(windows.every(window => !window.inert && !window.style.transform)).toBe(true);
  config.contentMode = 'continuous';
  const continuous = controlVideoLayout(config, vi.fn());
  try { continuous.syncContent(1); expect(windows[0].scrollTop).toBe(1200); }
  finally { continuous.dispose(); }
});

it.each(['continuous', 'switch'] as const)('publishes local anchor progress and lifecycle for component CSS in %s mode', contentMode => {
  const { config, blocks } = setup(); config.contentMode = contentMode;
  vi.stubGlobal('innerHeight', 800);
  const layout = controlVideoLayout(config, vi.fn());
  let pageScroll = 0;
  blocks.forEach((block, i) => {
    vi.spyOn(block, 'getBoundingClientRect').mockImplementation(() => ({ top: [0, 700, 3100][i] - pageScroll } as DOMRect));
    Object.defineProperty(block.parentElement!, 'scrollHeight', { value: 2400 });
  });
  const windows = blocks.map(block => block.parentElement!);
  const progress = (i: number) => Number(windows[i].style.getPropertyValue('--scene-anchor-progress'));
  const states = () => windows.map(node => node.dataset.sceneAnchorState);
  try {
    layout.refresh(); layout.syncContent(1);
    expect(progress(0)).toBe(.5); expect(states()).toEqual(['active', 'before', 'before']);
    expect(windows[0].dataset.sceneContentMode).toBe(contentMode);
    layout.syncContent(2, 16, 160);
    expect(progress(0)).toBe(1); expect(progress(1)).toBe(0);
    expect(states()).toEqual(['after', 'active', 'before']);
    layout.syncContent(6); expect(progress(1)).toBe(.5);
    layout.syncContent(1); expect(progress(0)).toBe(.5);
    pageScroll = 3100 + 1200; layout.syncContent(10);
    expect(progress(2)).toBe(.5); expect(states()).toEqual(['after', 'after', 'active']);
    pageScroll = 3100 + 2400; layout.syncContent(10);
    expect(progress(2)).toBe(1); expect(states()[2]).toBe('after');
    pageScroll = -100; layout.syncContent(0);
    expect(states()).toEqual(['before', 'before', 'before']);
  } finally { layout.dispose(); }
  windows.forEach(node => {
    expect(node.hasAttribute('data-scene-anchor-state')).toBe(false);
    expect(node.hasAttribute('data-scene-content-mode')).toBe(false);
    expect(node.style.getPropertyValue('--scene-anchor-progress')).toBe('');
  });
});

it.each(['continuous', 'switch'] as const)('plays the final anchor interval through video end in %s mode, including resize and reverse', contentMode => {
  const { config, blocks } = setup(); config.end = config.duration = 14; config.contentMode = contentMode;
  vi.stubGlobal('innerHeight', 800);
  let scroll = 0;
  blocks.forEach((block, i) => {
    vi.spyOn(block, 'getBoundingClientRect').mockImplementation(() => ({ top: [0, 700, 3100][i] - scroll } as DOMRect));
    Object.defineProperty(block.parentElement!, 'scrollHeight', { value: 2400 });
  });
  const layout = controlVideoLayout(config, vi.fn());
  try {
    expect(layout.tracks[2].style.height).toBe('2000px'); // 4 s × 300 + viewport exit
    for (const [position, time, text] of [[3100, 10, 0], [3700, 12, 800], [4300, 14, 1600], [3700, 12, 800]]) {
      scroll = position;
      expect(timeAtDistance(config, layout.distance())).toBe(time);
      layout.syncContent(time);
      expect(blocks[2].parentElement!.scrollTop).toBe(text);
      expect(blocks[2].parentElement!.style.transform).toBe('translateY(0px)');
    }
    expect(layout.scrollDriver.route().map(point => point.time)).toEqual([0, 0, 2, 10, 14]);
    expect(layout.scrollDriver.route().at(-1)?.resetOnEnter).toBe(true);
    expect(layout.scrollDriver.route().at(-2)?.resetOnEnter).toBeUndefined();
    scroll = 4700; layout.syncContent(14);
    expect(blocks[2].parentElement!.style.transform).toBe('translateY(-400px)');
    vi.stubGlobal('innerHeight', 500); layout.refresh();
    expect(layout.tracks[2].style.height).toBe('1700px');
    scroll = 3700; layout.syncContent(12);
    expect(blocks[2].parentElement!.scrollTop).toBe(950);
  } finally { layout.dispose(); }
});

it.each(['continuous', 'switch'] as const)('waits for both independently scrolled content and video in %s mode', contentMode => {
  const { config, blocks } = setup();
  config.contentMode = contentMode; config.independentContentScroll = true; config.contentScrollSpeed = 1;
  config.end = config.duration = 14; config.anchors[0].hold = 0;
  vi.stubGlobal('innerHeight', 800);
  let scroll = 0;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  blocks.forEach((block, i) => {
    vi.spyOn(block, 'getBoundingClientRect').mockImplementation(() => ({ top: blocks.slice(0, i).reduce((sum, previous) => sum + parseFloat(previous.parentElement!.parentElement!.style.height || '0'), 0) - scroll } as DOMRect));
    Object.defineProperty(block.parentElement!, 'scrollHeight', { value: [3200, 1200, 2400][i] });
  });
  const layout = controlVideoLayout(config, vi.fn());
  const show = (position: number) => {
    scroll = position; const time = timeAtDistance(config, layout.distance()); layout.syncContent(time); return time;
  };
  try {
    expect(layout.tracks[0].style.height).toBe(contentMode === 'switch' ? '2400px' : '3200px');
    expect(show(1200)).toBe(2); // Video finished, text only half-way; still first block.
    expect(blocks[0].parentElement!.scrollTop).toBe(1200);
    expect(blocks[0].parentElement!.dataset.sceneAnchorState).toBe('active');
    expect(blocks[0].parentElement!.style.getPropertyValue('--scene-anchor-progress')).toBe('0.5');
    expect(blocks[1].parentElement!.dataset.sceneAnchorState).toBe('before');
    const second = parseFloat(layout.tracks[0].style.height);
    expect(show(second + 1200)).toBe(6); // Text finished early, video only half-way.
    expect(blocks[1].parentElement!.scrollTop).toBe(400);
    expect(blocks[1].parentElement!.style.transform).toBe('translateY(0px)');
    expect(show(second + 1800)).toBe(8);
    expect(blocks[1].parentElement!.scrollTop).toBe(400);
    expect(show(1200)).toBe(2); expect(blocks[0].parentElement!.scrollTop).toBe(1200);
    const route = layout.scrollDriver.route();
    expect(route.find(point => point.scroll === 600)?.time).toBe(2);
    expect(route.find(point => point.scroll === second)?.time).toBe(2);
    expect(route.at(-1)?.resetOnEnter).toBe(true);
    layout.syncContent(6, 0, 0, true); // Manual preview ignores physical scroll, Stop restores it.
    expect(blocks[1].parentElement!.dataset.sceneAnchorState).toBe('active');
    expect(show(1200)).toBe(2); expect(blocks[0].parentElement!.dataset.sceneAnchorState).toBe('active');
    vi.stubGlobal('innerHeight', 500); layout.refresh();
    expect(layout.tracks[0].style.height).toBe(contentMode === 'switch' ? '2700px' : '3200px');
  } finally { layout.dispose(); }
  expect(blocks.every(block => block.parentElement!.style.position === '')).toBe(true);
});

it.each(['continuous', 'switch'] as const)('optionally extends each anchor speed cap to waiting text in %s mode without capping the exit', contentMode => {
  const { config, blocks } = setup();
  config.contentMode = contentMode; config.independentContentScroll = true;
  config.end = config.duration = 14; config.anchors[0].hold = 0;
  config.anchors[0].maxScrollVideoRate = .5;
  config.anchors[1].maxScrollVideoRate = null;
  vi.stubGlobal('innerHeight', 800);
  blocks.forEach((block, i) => {
    vi.spyOn(block, 'getBoundingClientRect').mockImplementation(() => ({ top: blocks.slice(0, i).reduce((sum, previous) => sum + parseFloat(previous.parentElement!.parentElement!.style.height || '0'), 0) } as DOMRect));
    Object.defineProperty(block.parentElement!, 'scrollHeight', { value: 4000 });
  });
  let layout = controlVideoLayout(config, vi.fn());
  expect(limitScrollStep(layout.scrollDriver.route(), 600, 2000, 1)).toBe(2000);
  layout.dispose();
  config.limitContentWhileVideoWaits = true;
  layout = controlVideoLayout(config, vi.fn());
  try {
    const route = layout.scrollDriver.route();
    expect(limitScrollStep(route, 600, 2000, 1, 3)).toBe(750); // Local .5× wins.
    expect(limitScrollStep(route, 2000, 600, 1, 3)).toBe(1850);
    const second = parseFloat(layout.tracks[0].style.height);
    expect(limitScrollStep(route, second + 2400, second + 3000, 0)).toBe(second + 3000); // Explicit unlimited.
    const third = second + parseFloat(layout.tracks[1].style.height);
    expect(limitScrollStep(route, third + 1200, third + 3000, 1, 2)).toBe(third + 1800); // Global 2×.
    expect(route.at(-1)?.resetOnEnter).toBe(true);
    if (contentMode === 'continuous') expect(limitScrollStep(route, 3200, second, 0)).toBe(second);
  } finally { layout.dispose(); }
});


it('ignores out-of-range anchors and their selectors without reserving space or navigation targets', () => {
  const { config, blocks } = setup();
  config.duration = config.end = 1;
  config.anchors[1].selector = '#missing';
  const layout = controlVideoLayout(config, vi.fn());
  try {
    expect(layout.blocks).toEqual([blocks[0]]);
    expect(layout.anchorPosition('b')).toBeNull();
    expect(layout.anchorPosition('c')).toBeNull();
    expect(blocks[2].parentElement!.hasAttribute('data-scene-video-window')).toBe(false);
    expect(layout.scrollDriver.route().at(-1)!.time).toBe(1);
  } finally { layout.dispose(); }
});
