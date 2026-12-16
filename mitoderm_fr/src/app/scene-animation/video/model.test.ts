import { describe, expect, it } from 'vitest';
import { createVideo, parseVideo, videoSegments, timeAtDistance, advanceFromScroll, removeVideoAnchor, replaceVideoSource } from './model';
import { readSceneDefinition } from '../sceneDocument';
import { mergeSceneFile } from '../sceneFile';

describe('video route', () => {
  const video = { ...createVideo('/video.mp4', 'Video', 12), pixelsPerSecond: 300,
    anchors: [{ id: 'a', name: 'A', time: 2, selector: '#a', hold: 150 }, { id: 'b', name: 'B', time: 5, selector: '#b', hold: 0 }, { id: 'c', name: 'C', time: 12, selector: '#c', hold: 0 }], start: 2 };
  it('calculates distances from durations with a hold before each segment', () => {
    expect(videoSegments(video).map(s => [s.offset, s.distance])).toEqual([[0, 1050], [1050, 2100]]);
    expect(timeAtDistance(video, -1)).toBe(2);
    expect(timeAtDistance(video, 100)).toBe(2);
    expect(timeAtDistance(video, 600)).toBe(3.5);
    expect(timeAtDistance(video, 1050)).toBe(5);
    expect(timeAtDistance(video, 99999)).toBe(12);
    expect(timeAtDistance(video, 600)).toBe(3.5); // Reverse is deterministic.
  });
  it('integrates measured scroll speed without accumulating drift at boundaries', () => {
    expect(advanceFromScroll(video, 0, 600, 200)).toEqual({ time: 3.5, rate: 7.5 });
    expect(advanceFromScroll(video, 600, 0, 200)).toEqual({ time: 2, rate: -7.5 });
    expect(advanceFromScroll(video, 600, 600, 16)).toEqual({ time: 3.5, rate: 0 });
  });
  it('round-trips separately from 3D anchors in the component document', () => {
    const doc = { version: 2, objects: [], video };
    expect(readSceneDefinition(mergeSceneFile(doc, readSceneDefinition(doc))).video).toEqual(video);
  });
  it('rejects temporary URLs, invalid ranges, unordered timecodes and duplicate sections', () => {
    for (const patch of [{ src: 'blob:temporary' }, { src: 'javascript:alert(1)' }, { end: 20 }, { pixelsPerSecond: 0 }, { anchors: [...video.anchors].reverse() }, { anchors: video.anchors.map(a => ({ ...a, selector: '#a' })) }]) {
      expect(() => parseVideo({ ...video, ...patch })).toThrow();
    }
  });
  it('allows incomplete selector drafts while preserving the route contract', () => {
    expect(parseVideo(createVideo('/video.mp4', 'Video', 10)).anchors).toHaveLength(2);
    expect(() => parseVideo({ ...video, anchors: [{ ...video.anchors[0], time: 1 }, ...video.anchors.slice(1)] })).toThrow();
  });
});

it('persists the scroll container separately from the story wrapper and accepts older configs', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  expect(parseVideo({ ...video, scrollContainer: '#scroll', wrapper: '#story' }).scrollContainer).toBe('#scroll');
  const { scrollContainer, ...legacy } = video;
  expect(() => parseVideo(legacy)).not.toThrow();
  for (const scrollContainer of [null, 12, 'x'.repeat(301)]) expect(() => parseVideo({ ...video, scrollContainer })).toThrow();
});

it('stores smoothing in scene JSON, reads older files and rejects invalid values', () => {
  const video = { ...createVideo('/video.mp4', 'Video', 10), smoothingMs: 300 };
  const document = { version: 2, objects: [], video };
  expect(readSceneDefinition(mergeSceneFile(document, readSceneDefinition(document))).video?.smoothingMs).toBe(300);
  const { smoothingMs, ...legacy } = video; expect(() => parseVideo(legacy)).not.toThrow();
  for (const smoothingMs of [-1, 2001, NaN, '300', null]) expect(() => parseVideo({ ...video, smoothingMs })).toThrow();
});

it('keeps the backdrop class in the component scene file and validates it', () => {
  const video = { ...createVideo('/video.mp4', 'Video', 10), backdropClass: 'product-video dark' };
  const document = { version: 2, objects: [], video };
  expect(readSceneDefinition(mergeSceneFile(document, readSceneDefinition(document))).video?.backdropClass).toBe('product-video dark');
  expect(() => parseVideo({ ...video, backdropClass: '<script>' })).toThrow();
});
it('preserves and validates the optional backdrop start setting', () => {
  const video = { ...createVideo('/video.mp4', 'Video', 10), backdropExtendToTop: true };
  expect(parseVideo(video).backdropExtendToTop).toBe(true);
  expect(parseVideo(createVideo('/video.mp4', 'Video', 10)).backdropExtendToTop).toBeUndefined();
  expect(() => parseVideo({ ...video, backdropExtendToTop: 'yes' })).toThrow();
});

it('round-trips the 1x limit and per-anchor stacking values with backward compatibility', () => {
  const video = { ...createVideo('/video.mp4', 'Video', 10), limitScrollToVideo: true };
  video.anchors[0].zIndex = 5;
  const document = { version: 2, objects: [], video };
  expect(readSceneDefinition(mergeSceneFile(document, readSceneDefinition(document))).video).toEqual(video);
  expect(() => parseVideo({ ...video, limitScrollToVideo: 'yes' })).toThrow();
  for (const zIndex of [1.5, 1001, null]) expect(() => parseVideo({ ...video, anchors: [{ ...video.anchors[0], zIndex }, video.anchors[1]] })).toThrow();
});

it('saves sticky exit independently of the scroll cap and accepts older configs', () => {
  const video = { ...createVideo('/video.mp4', 'Video', 10), stickyExit: true, limitScrollToVideo: false };
  const document = { version: 2, objects: [], video };
  expect(readSceneDefinition(mergeSceneFile(document, readSceneDefinition(document))).video).toEqual(video);
  const { stickyExit, ...legacy } = video; expect(parseVideo(legacy).stickyExit).toBeUndefined();
  expect(() => parseVideo({ ...video, stickyExit: 'yes' })).toThrow();
});

it('persists fractional scroll rate limits and rejects invalid saved values', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  expect(parseVideo(video).maxScrollVideoRate).toBeUndefined();
  for (const maxScrollVideoRate of [.1, .5, 1, 2, 3, 100]) {
    const configured = { ...video, maxScrollVideoRate };
    expect(parseVideo(JSON.parse(JSON.stringify(configured)))).toEqual(configured);
  }
  for (const maxScrollVideoRate of [0, -.5, Infinity, NaN, '3', null, 101]) {
    expect(() => parseVideo({ ...video, maxScrollVideoRate })).toThrow();
  }
});

it('persists optional scroll accumulation without changing legacy configurations', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  expect(parseVideo(video).accumulateScroll).toBeUndefined();
  for (const accumulateScroll of [true, false]) expect(parseVideo(JSON.parse(JSON.stringify({ ...video, accumulateScroll })))).toEqual({ ...video, accumulateScroll });
  for (const accumulateScroll of [0, 'false', null]) expect(() => parseVideo({ ...video, accumulateScroll })).toThrow();
});

it('validates the optional relative tail coefficient', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  expect(parseVideo(video).scrollTailFactor).toBeUndefined();
  for (const scrollTailFactor of [0, .5, 1]) expect(parseVideo({ ...video, scrollTailFactor }).scrollTailFactor).toBe(scrollTailFactor);
  for (const scrollTailFactor of [-1, 1.1, '0.5']) expect(() => parseVideo({ ...video, scrollTailFactor })).toThrow();
});

it('round-trips per-segment limits including unlimited and validates custom rates', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  for (const maxScrollVideoRate of [undefined, null, .1, .5, 3, 100]) {
    const value = { ...video, anchors: video.anchors.map((a, i) => i ? a : { ...a, maxScrollVideoRate }) };
    expect(parseVideo(JSON.parse(JSON.stringify(value))).anchors[0].maxScrollVideoRate).toBe(maxScrollVideoRate);
  }
  for (const maxScrollVideoRate of [0, -1, 101, '3', false]) {
    expect(() => parseVideo({ ...video, anchors: [{ ...video.anchors[0], maxScrollVideoRate }, video.anchors[1]] })).toThrow();
  }
});

it('validates and round-trips anchor accumulation and reset settings', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  for (const field of ['accumulateScroll', 'resetScrollOnEnter']) {
    for (const value of [undefined, true, false]) {
      const saved = { ...video, anchors: video.anchors.map(a => ({ ...a, [field]: value })) };
      expect(parseVideo(JSON.parse(JSON.stringify(saved))).anchors[0][field]).toBe(value);
    }
    for (const value of [null, 0, 'true']) expect(() => parseVideo({ ...video, anchors: video.anchors.map(a => ({ ...a, [field]: value })) })).toThrow();
  }
});
it('validates and round trips independent text smoothing, including older files', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  expect(video.contentSmoothingMs).toBe(160);
  for (const contentSmoothingMs of [0, 160, 500, 2000]) {
    expect(parseVideo(JSON.parse(JSON.stringify({ ...video, contentSmoothingMs }))).contentSmoothingMs).toBe(contentSmoothingMs);
  }
  for (const contentSmoothingMs of [-1, 2001, NaN, '160']) {
    expect(() => parseVideo({ ...video, contentSmoothingMs })).toThrow();
  }
  delete video.contentSmoothingMs;
  expect(parseVideo(video).contentSmoothingMs).toBeUndefined();
});

it('persists content presentation mode while keeping legacy video configs valid', () => {
  const video = createVideo('/test.mp4', 'Test', 10);
  expect(video.contentMode).toBe('continuous');
  for (const contentMode of ['continuous', 'switch']) {
    expect(parseVideo(JSON.parse(JSON.stringify({ ...video, contentMode }))).contentMode).toBe(contentMode);
  }
  expect(() => parseVideo({ ...video, contentMode: 'invalid' })).toThrow();
  delete video.contentMode;
  expect(parseVideo(video).contentMode).toBeUndefined();
});

it('removes video anchors, joins adjacent intervals and preserves range boundaries', () => {
  const video = createVideo('/test.mp4', 'Test', 10);
  video.anchors.splice(1, 0, { id: 'middle', name: 'Middle', time: 4, selector: '#middle', hold: 120, maxScrollVideoRate: .5 });
  const middle = removeVideoAnchor(video, 'middle');
  expect(middle.anchors.map(a => a.time)).toEqual([0, 10]);
  expect(videoSegments(middle)).toHaveLength(1);
  const first = removeVideoAnchor(video, 'video-start');
  expect(first.start).toBe(0); expect(first.end).toBe(10);
  expect(first.anchors[0].selector).toBe('#middle');
  const last = removeVideoAnchor(video, 'video-end');
  expect(last.end).toBe(10); expect(last.anchors[1].hold).toBe(120);
  expect(videoSegments(last).map(s => [s.anchor.time, s.end.time])).toEqual([[0, 4], [4, 10]]);
  expect(timeAtDistance(last, 2220)).toBe(7);
  expect(last.duration).toBe(10);
  expect(last.anchors[1].maxScrollVideoRate).toBe(.5);
  expect(parseVideo(JSON.parse(JSON.stringify(last)))).toEqual(last);
  expect(video.anchors).toHaveLength(3); expect(video.anchors[1].hold).toBe(120);
  expect(() => removeVideoAnchor(middle, 'video-start')).toThrow('две');
  expect(() => removeVideoAnchor(video, 'missing')).toThrow('найдена');
});

it('round-trips independent content speed while keeping legacy scenes in synchronized mode', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  expect(video.independentContentScroll ?? false).toBe(false);
  for (const contentScrollSpeed of [.1, .5, 1, 2, 10]) {
    const next = parseVideo(JSON.parse(JSON.stringify({ ...video, independentContentScroll: true, contentScrollSpeed })));
    expect(next.contentScrollSpeed).toBe(contentScrollSpeed);
    expect(next.independentContentScroll).toBe(true);
  }
  for (const contentScrollSpeed of [0, -.5, 11, NaN, '1']) expect(() => parseVideo({ ...video, contentScrollSpeed })).toThrow();
  expect(() => parseVideo({ ...video, independentContentScroll: 'true' })).toThrow();
});

it('persists the optional speed cap during content waits, defaulting old scenes to off', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  expect(parseVideo(video).limitContentWhileVideoWaits).toBeUndefined();
  for (const limitContentWhileVideoWaits of [true, false]) {
    expect(parseVideo(JSON.parse(JSON.stringify({ ...video, limitContentWhileVideoWaits }))).limitContentWhileVideoWaits).toBe(limitContentWhileVideoWaits);
  }
  for (const limitContentWhileVideoWaits of [null, 'true', 1]) expect(() => parseVideo({ ...video, limitContentWhileVideoWaits })).toThrow();
});

it('persists per-anchor click navigation and validates speed and freeze settings', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  const navigation = { selector: '#next', speed: 1200, freezeVideo: true };
  video.anchors[1].navigation = navigation;
  expect(parseVideo(JSON.parse(JSON.stringify(video))).anchors[1].navigation).toEqual(navigation);
  for (const patch of [{ speed: 0 }, { speed: 20001 }, { speed: NaN }, { selector: 2 }, { freezeVideo: 'yes' }]) {
    expect(() => parseVideo({ ...video, anchors: [video.anchors[0], { ...video.anchors[1], navigation: { ...navigation, ...patch } }] })).toThrow();
  }
});


it('persists shared navigation speed and allows anchors to inherit it', () => {
  const video = { ...createVideo('/video.mp4', 'Video', 10), navigationSpeed: 900 };
  const navigation = { selector: '#next', freezeVideo: false };
  video.anchors[1].navigation = navigation;
  expect(parseVideo(JSON.parse(JSON.stringify(video)))).toEqual(video);
  const instant = { ...video, navigationSpeed: 'instant' };
  instant.anchors[1].navigation = { ...navigation, speed: 'instant' };
  expect(parseVideo(JSON.parse(JSON.stringify(instant)))).toEqual(instant);
  const { navigationSpeed, ...legacy } = video;
  expect(parseVideo(legacy).navigationSpeed).toBeUndefined();
  for (const navigationSpeed of [99, 20001, NaN, '900', null]) expect(() => parseVideo({ ...video, navigationSpeed })).toThrow();
});

it('persists per-slide scene autoplay and validates its saved value', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  video.anchors[1].autoplay = true;
  const document = { version: 2, objects: [], video };
  expect(readSceneDefinition(mergeSceneFile(document, readSceneDefinition(document))).video).toEqual(video);
  expect(() => parseVideo({ ...video, anchors: [video.anchors[0], { ...video.anchors[1], autoplay: 'yes' }] })).toThrow();
});

it('replaces media without retiming anchors or losing settings, clips the final interval and reactivates points for longer media', () => {
  const original = createVideo('/old.mp4', 'My video', 12);
  original.anchors.splice(1, 0, { id: 'middle', name: 'Middle', time: 4, selector: '#middle', hold: 0, maxScrollVideoRate: .5,
    navigation: { selector: '#go', speed: 1500, freezeVideo: true } });
  original.independentContentScroll = true; original.wrapper = '#story';
  const short = replaceVideoSource(original, '/short.mp4', 6);
  expect(short.anchors).toEqual(original.anchors);
  expect(short).toMatchObject({ name: 'My video', duration: 6, end: 6, wrapper: '#story', independentContentScroll: true });
  expect(videoSegments(short).map(s => [s.anchor.time, s.end.time, s.distance])).toEqual([[0, 4, 1200], [4, 6, 600]]);
  expect(timeAtDistance(short, 99999)).toBe(6);
  expect(parseVideo(JSON.parse(JSON.stringify(short)))).toEqual(short);
  const long = replaceVideoSource(short, '/long.mp4', 15);
  expect(long.anchors).toEqual(original.anchors);
  expect(videoSegments(long).map(s => [s.anchor.time, s.end.time])).toEqual([[0, 4], [4, 12], [12, 15]]);
  expect(original.duration).toBe(12);
});
it('keeps all anchors even when the replacement ends before the first point', () => {
  const original = createVideo('/old.mp4', 'Video', 12);
  original.start = original.anchors[0].time = 8;
  const short = replaceVideoSource(original, '/short.mp4', 3);
  expect(short.anchors.map(a => a.time)).toEqual([8, 12]);
  expect(short.start).toBe(0); expect(short.end).toBe(3);
  expect(videoSegments(short)).toEqual([]);
  expect(() => parseVideo(short)).not.toThrow();
});

it('does not retime inactive points when deleting another inactive anchor', () => {
  const original = createVideo('/old.mp4', 'Video', 12);
  original.start = original.anchors[0].time = 8;
  original.anchors.splice(1, 0, { id: 'middle', name: 'Middle', time: 10, selector: '', hold: 0 });
  const short = replaceVideoSource(original, '/short.mp4', 3);
  expect(removeVideoAnchor(short, 'video-end').anchors.map(a => a.time)).toEqual([8, 10]);
});
it('preserves and validates video autoplay independently of slide autoplay', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  expect(parseVideo(video).autoplay).toBeUndefined();
  expect(parseVideo({ ...video, autoplay: true }).autoplay).toBe(true);
  expect(() => parseVideo({ ...video, autoplay: 'yes' })).toThrow();
  expect(parseVideo(video).loop ?? false).toBe(false);
  expect(parseVideo({ ...video, loop: true }).loop).toBe(true);
  expect(() => parseVideo({ ...video, loop: 'yes' })).toThrow();
});

it('preserves the optional WebGL renderer flag and rejects non-boolean values', () => {
  const video = createVideo('/video.mp4', 'Video', 10);
  expect(parseVideo(video).useWebGL).toBeUndefined();
  expect(parseVideo({ ...video, useWebGL: false }).useWebGL).toBe(false);
  expect(parseVideo({ ...video, useWebGL: true }).useWebGL).toBe(true);
  expect(() => parseVideo({ ...video, useWebGL: 'yes' })).toThrow();
});

it('persists and validates catch-up playback settings', () => {
  const video = { ...createVideo('/video.mp4', 'Video', 10), catchUp: true, catchUpRate: 2, resetOnAnchor: true, reverseCatchUp: true };
  expect(parseVideo(JSON.parse(JSON.stringify(video)))).toEqual(video);
  expect(parseVideo({ ...video, reverseCatchUp: false }).reverseCatchUp).toBe(false);
  expect(parseVideo(createVideo('/video.mp4', 'Video', 10)).reverseCatchUp).toBeUndefined();
  expect(() => parseVideo({ ...video, reverseCatchUp: 'yes' })).toThrow();
  expect(() => parseVideo({ ...video, catchUp: 'yes' })).toThrow();
  expect(() => parseVideo({ ...video, catchUpRate: 0 })).toThrow();
  expect(() => parseVideo({ ...video, catchUpRate: 11 })).toThrow();
  expect(() => parseVideo({ ...video, resetOnAnchor: 'yes' })).toThrow();
});

it('preserves measured frame rate and validates independent render FPS settings', () => {
  const video = { ...createVideo('/video.mp4', 'Video', 10), sourceFps: 24, sourceFrameRateType: 'constant' as const, renderFpsMode: 'custom' as const, customFps: 12 };
  expect(parseVideo(JSON.parse(JSON.stringify(video)))).toEqual(video);
  expect(parseVideo({ ...video, renderFpsMode: 'adaptive', customFps: undefined })).toMatchObject({ renderFpsMode: 'adaptive', sourceFps: 24 });
  expect(parseVideo(createVideo('/video.mp4', 'Video', 10)).renderFpsMode).toBeUndefined();
  for (const patch of [{ sourceFps: 0 }, { sourceFps: NaN }, { sourceFrameRateType: 'fast' }, { renderFpsMode: 'automatic' }, { renderFpsMode: 'custom', customFps: undefined }, { renderFpsMode: 'custom', customFps: 0 }, { renderFpsMode: 'custom', customFps: 241 }]) {
    expect(() => parseVideo({ ...video, ...patch })).toThrow();
  }
});
