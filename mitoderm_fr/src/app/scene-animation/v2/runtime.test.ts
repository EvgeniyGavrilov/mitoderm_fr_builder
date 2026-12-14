import { afterEach, expect, it, vi } from 'vitest';
import { readRoute, TimelinePlayer } from './runtime';
import { initialTimeline, newTrack, type Waypoint } from './model';
import { defaultOrbit, samplePath } from '../motion';
const anchors: Waypoint[] = ['a', 'b', 'c'].map(id => ({ id, name: id, selector: `#${id}`, edge: 'start', viewport: 0 }));
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });
function page() {
  let scroll = 0;
  anchors.forEach((anchor, index) => {
    const element = document.createElement('section'); element.id = anchor.id; document.body.append(element);
    vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => ({ top: index * 1000 - scroll, height: 200 } as DOMRect));
  });
  return (value: number) => { scroll = value; };
}
function player() {
  const project = initialTimeline(); project.anchors = anchors;
  project.tracks = [{ ...newTrack('card'), steps: Object.fromEntries(anchors.slice(0, -1).map(a => [a.id, { id: a.id, name: a.id, duration: 1000, easing: 'linear', frames: [{ at: 0, values: { x: 0 } }, { at: 1, values: { x: 10 } }] }])) }];
  return new TimelinePlayer(project);
}
it('uses block edges, viewport lines and contiguous scroll intervals in both directions', () => {
  const scroll = page(), runtime = player();
  for (const [s, x] of [[0, 0], [500, 5], [1000, 10], [1500, 15], [2000, 20], [1000, 10], [500, 5]]) {
    scroll(s); expect(runtime.evaluate(0, false).values.card.x).toBe(x);
  }
  scroll(200);
  expect(readRoute([{ ...anchors[0], edge: 'end' }, ...anchors.slice(1)]).reading?.progress).toBe(0);
  expect(readRoute([{ ...anchors[0], viewport: .5 }, ...anchors.slice(1)]).reading?.progress).toBeGreaterThan(.2);
});
it('activates autoplay only for the current scene slide, including the final anchor', () => {
  const scroll = page(), runtime = player();
  runtime.project.anchors = anchors.map(anchor => ({ ...anchor, autoplay: true }));
  scroll(0); runtime.evaluate(0, false);
  expect(document.querySelector('#a')).toHaveAttribute('data-scene-autoplay-active', 'true');
  scroll(1000); runtime.evaluate(1, false);
  expect(document.querySelector('#a')).not.toHaveAttribute('data-scene-autoplay-active');
  expect(document.querySelector('#b')).toHaveAttribute('data-scene-autoplay-active', 'true');
  scroll(2000); runtime.evaluate(2, false);
  expect(document.querySelector('#b')).not.toHaveAttribute('data-scene-autoplay-active');
  expect(document.querySelector('#c')).toHaveAttribute('data-scene-autoplay-active', 'true');
  runtime.reset();
  expect(document.querySelector('#c')).not.toHaveAttribute('data-scene-autoplay-active');
});

it('reports invalid selectors and reversed ranges without applying motion or pinning', () => {
  page(); const runtime = player(); runtime.project.tracks[0].pin = true;
  runtime.project.anchors = [anchors[1], anchors[0], anchors[2]];
  expect(readRoute(runtime.project.anchors).error).toMatch(/сверху вниз/);
  expect(readRoute(runtime.project.anchors).error).toContain('1 «b» (начало блока, 0% окна) → 2 «a»');
  expect(readRoute(runtime.project.anchors).error).toContain('-1000 px');
  expect(runtime.evaluate(0, false)).toEqual({ values: {}, pin: undefined });
  expect(readRoute([{ ...anchors[0], selector: '[' }, anchors[2]]).error).toMatch(/Некорректный CSS/);
});
it('identifies a collapsed interval caused by viewport lines even when DOM order is correct', () => {
  page();
  const result = readRoute([{ ...anchors[0], edge: 'end' }, { ...anchors[1], viewport: 800 / window.innerHeight }, anchors[2]]);
  expect(result.error).toContain('1 «a» (конец блока, 0% окна) → 2 «b»');
  expect(result.error).toContain('интервал 0 px');
});
it('uses the document origin of a picked fixed Navbar, including its end edge', () => {
  const scroll = page(), runtime = player();
  const header = document.querySelector('#a')!;
  header.setAttribute('data-scene-scroll-anchor', 'site-header');
  header.setAttribute('style', 'position:fixed;top:0');
  const marker = document.createElement('div'); marker.dataset.sceneAnchor = 'site-header';
  header.before(marker);
  let offset = 0;
  vi.spyOn(marker, 'getBoundingClientRect').mockImplementation(() => ({ top: -offset, height: 0 } as DOMRect));
  vi.spyOn(header, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 76 } as DOMRect);
  for (const [s, x] of [[0, 0], [500, 5], [1000, 10], [1500, 15], [500, 5]]) {
    offset = s; scroll(s); expect(runtime.evaluate(0, false).values.card.x).toBe(x);
  }
  offset = 76; scroll(76);
  expect(readRoute([{ ...anchors[0], edge: 'end' }, ...anchors.slice(1)]).reading?.progress).toBe(0);
});
it('synchronizes external progress, events, reduced motion, and reset independently of DOM anchors', () => {
  const runtime = player(), track = runtime.project.tracks[0];
  track.driver = 'progress'; track.source = 'upload';
  runtime.setProgress('upload', .75); expect(runtime.evaluate(0, false).values.card.x).toBe(15);
  runtime.setProgress('upload', .25); expect(runtime.evaluate(0, false).values.card.x).toBe(5);
  track.driver = 'event'; runtime.emit('upload', 100);
  expect(runtime.evaluate(1100, false).values.card.x).toBe(10);
  expect(runtime.evaluate(100, true).values.card.x).toBe(20);
  runtime.reset(); expect(runtime.evaluate(2000, false).values.card).toBeUndefined();
});
it('previews an exact rebased path with a stable guide and resumes scroll after clearing preview', () => {
  const scroll = page(), runtime = player(), track = runtime.project.tracks[0];
  track.steps.b.path = defaultOrbit();
  runtime.preview = { targetId: 'card', index: 1, progress: .25 };
  const a = runtime.evaluate(0, false), b = runtime.evaluate(1, false);
  expect(a.guide?.path).toBe(b.guide?.path);
  expect(samplePath(a.guide!.path, 0)[0]).toBeCloseTo(10);
  expect(a.values.card.x).toBeCloseTo(8);
  expect(a.values.card.y).toBeCloseTo(2);
  runtime.preview = null; scroll(500);
  expect(runtime.evaluate(2, false).guide).toBeUndefined();
  expect(runtime.evaluate(2, false).values.card.x).toBe(5);
});

it('does not query page anchors for static, disabled or external-progress tracks', () => {
  const runtime = player(), track = runtime.project.tracks[0];
  const query = vi.spyOn(document, 'querySelectorAll');
  try {
    track.driver = 'progress'; runtime.setProgress('upload', .5); runtime.evaluate(0, false);
    expect(runtime.usesScroll()).toBe(false); expect(query).not.toHaveBeenCalled();
    track.driver = 'scroll'; track.enabled = false; runtime.evaluate(1, false);
    expect(query).not.toHaveBeenCalled();
    track.enabled = true; runtime.evaluate(2, false); expect(query).toHaveBeenCalled();
  } finally { query.mockRestore(); }
});
