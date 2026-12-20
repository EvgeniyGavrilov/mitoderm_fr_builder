import { mockVideoFrameRects, addComponentZoneFixtures } from '@test/mockVideoFrameRects';
import * as THREE from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createVideoRuntime } from './runtime';
import { createVideo } from './model';

let frames: Map<number, FrameRequestCallback>, id = 0, videos: HTMLVideoElement[], scroll = 0;
beforeEach(() => {
  vi.stubGlobal('innerHeight', 800);
  mockVideoFrameRects();
  frames = new Map(); videos = []; scroll = 0;
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { frames.set(++id, fn); return id; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const create = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag: string, options?: ElementCreationOptions) => {
    const element = create(tag, options);
    if (tag === 'video') {
      const video = element as HTMLVideoElement; videos.push(video);
      Object.defineProperties(video, { readyState: { configurable: true, value: 2 }, duration: { value: 10 }, seeking: { writable: true, value: false } });
    }
    return element;
  });
  document.body.innerHTML = '<div><section id="start"></section><section id="end"></section></div>';
  addComponentZoneFixtures();
  vi.spyOn(document.querySelector('#start')!, 'getBoundingClientRect').mockImplementation(() => ({ top: -scroll } as DOMRect));
  vi.spyOn(document.querySelector('#end')!, 'getBoundingClientRect').mockImplementation(() => ({ top: 3000 - scroll } as DOMRect));
});
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function tick(now = 0) { const pending = [...frames.values()]; frames.clear(); pending.forEach(fn => fn(now)); }
function setup(initialReadyState = 2) {
  const scene = new THREE.Scene(), cube = new THREE.Mesh(); scene.add(cube); const wake = vi.fn(), runtime = createVideoRuntime(scene, wake);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  const config = createVideo('/video.mp4', 'Video', 10); config.anchors[0].selector = '#start'; config.anchors[1].selector = '#end';
  runtime.set(config); Object.defineProperty(videos[0], 'readyState', { value: initialReadyState }); tick(); return { runtime, scene, cube, config, video: videos[0], wake };
}
function bindPlayer(runtime: ReturnType<typeof createVideoRuntime>) {
  const host = document.createElement('div'), canvas = document.createElement('canvas');
  host.append(canvas); document.body.prepend(host);
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ top: 0, left: 0, width: 1000, height: 800, bottom: 800 } as DOMRect);
  runtime.bind(canvas);
  return canvas;
}
function mockSlowDecoder(video: HTMLVideoElement) {
  let current = video.currentTime;
  const seeks: number[] = [];
  Object.defineProperty(video, 'currentTime', { configurable: true, get: () => current, set: value => {
    current = value; seeks.push(value);
    Object.assign(video, { seeking: true });
    Object.defineProperty(video, 'readyState', { value: 1 });
  } });
  return { seeks, complete() {
    Object.assign(video, { seeking: false });
    Object.defineProperty(video, 'readyState', { value: 2 });
    video.dispatchEvent(new Event('seeked'));
  } };
}

it('autoplays once and holds the final frame without assigned scroll anchors', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const runtime = createVideoRuntime(new THREE.Scene(), vi.fn());
  const config = { ...createVideo('/video.mp4', 'Video', 10), autoplay: true, start: 2, end: 8 };
  config.anchors[0].time = 2;
  const before = document.body.innerHTML;
  try {
    runtime.set(config); tick(); await Promise.resolve();
    const video = videos[0];
    expect(play).toHaveBeenCalledOnce();
    expect(video.muted).toBe(true); expect(video.playsInline).toBe(true);
    expect(video.currentTime).toBe(2); expect(video.loop).toBe(false);
    expect(runtime.status()).toMatchObject({ ready: true, pageReady: true, playing: true, preview: false, error: '' });
    expect(document.body.innerHTML).toBe(before);
    video.currentTime = 5; scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(video.currentTime).toBe(5);
    video.currentTime = 8; tick(200); expect(video.currentTime).toBe(8);
    expect(runtime.status().playing).toBe(false);
    window.dispatchEvent(new Event('resize')); tick(220);
    window.dispatchEvent(new Event('scroll')); tick(240);
    expect(video.currentTime).toBe(8); expect(play).toHaveBeenCalledOnce();
    runtime.preview(4); tick(300); expect(video.currentTime).toBe(4); expect(runtime.status().playing).toBe(false);
    runtime.preview(null); tick(400); await Promise.resolve(); expect(runtime.status().playing).toBe(true);
    runtime.enable(false); tick(500); expect(runtime.status().playing).toBe(false);
    runtime.enable(true); tick(600); await Promise.resolve(); expect(runtime.status().playing).toBe(true);
  } finally { runtime.dispose(); }
  expect(frames.size).toBe(0);
});

it('waits for media metadata and does not repeatedly retry rejected autoplay', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new Error('blocked'));
  const runtime = createVideoRuntime(new THREE.Scene(), vi.fn());
  try {
    runtime.set({ ...createVideo('/video.mp4', 'Video', 10), autoplay: true });
    const video = videos[0];
    Object.defineProperty(video, 'readyState', { value: 0 }); tick(); expect(play).not.toHaveBeenCalled();
    Object.defineProperty(video, 'readyState', { value: 2 }); video.dispatchEvent(new Event('loadedmetadata'));
    tick(100); await Promise.resolve();
    expect(play).toHaveBeenCalledOnce(); expect(runtime.status().playing).toBe(false);
    window.dispatchEvent(new Event('resize')); tick(200); tick(300);
    expect(play).toHaveBeenCalledOnce(); expect(runtime.status().error).not.toBe('');
  } finally { runtime.dispose(); }
});

it.each(['continuous', 'switch'] as const)('autoplay presents assigned %s overlays by time and retains the final component', async contentMode => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  bindPlayer(runtime);
  const first = document.querySelector('#start')!.parentElement!, last = document.querySelector('#end')!.parentElement!;
  try {
    runtime.set({ ...config, autoplay: true, contentMode, independentContentScroll: true, contentSmoothingMs: 0,
      anchors: [config.anchors[0], { ...config.anchors[1], time: 5 }] });
    tick(); await Promise.resolve();
    expect(first.style.position).toBe('absolute');
    expect(first.style.top).toBe('0px');
    expect(first.style.transform).toBe('none');
    expect(first.style.visibility).toBe('visible');
    video.currentTime = 2.5; tick(100);
    expect(first.scrollTop).toBe(0);
    expect(first.dataset.sceneAnchorState).toBe('active');
    expect(first.style.visibility).toBe('visible');
    video.currentTime = 5; tick(200);
    expect(last.style.top).toBe('0px');
    expect(last.dataset.sceneAnchorState).toBe('active');
    expect(last.style.visibility).toBe('visible');
    expect(last.inert).toBeFalsy();
    expect(first.inert).toBeTruthy();
    video.currentTime = 10; tick(300);
    expect(runtime.status()).toMatchObject({ playing: false, target: 10 });
    const finalPosition = last.style.top, finalScroll = last.scrollTop;
    scroll = 20000; window.dispatchEvent(new Event('scroll')); tick(400);
    window.dispatchEvent(new Event('resize')); tick(500);
    expect(video.currentTime).toBe(10); expect(video.loop).toBe(false);
    expect(last.style.top).toBe(finalPosition); expect(last.scrollTop).toBe(finalScroll);
    expect(last.inert).toBeFalsy();
  } finally { runtime.dispose(); }
});

it('activates an assigned scene at the final anchor after autoplay ends', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  bindPlayer(runtime);
  try {
    runtime.set({ ...config, autoplay: true, contentMode: 'switch',
      anchors: [config.anchors[0], { ...config.anchors[1], autoplay: true }] });
    tick(); await Promise.resolve();
    expect(document.querySelector('#end')).not.toHaveAttribute('data-scene-autoplay-active');
    expect(document.querySelector('#end')).toHaveAttribute('data-scene-player-owned', 'true');
    video.currentTime = 10; tick(100);
    expect(runtime.status().playing).toBe(false);
    expect(document.querySelector('#end')).toHaveAttribute('data-scene-autoplay-active', 'true');
    window.dispatchEvent(new Event('resize')); tick(200);
    expect(document.querySelector('#end')).toHaveAttribute('data-scene-autoplay-active', 'true');
    runtime.enable(false);
    expect(document.querySelector('#end')).not.toHaveAttribute('data-scene-autoplay-active');
    expect(document.querySelector('#end')).not.toHaveAttribute('data-scene-player-owned');
  } finally { runtime.dispose(); }
});

it('presents nested scene anchors in its player during looping playback and restores scroll layout on exit', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  const canvas = bindPlayer(runtime), first = document.querySelector('#start')!.parentElement!, last = document.querySelector('#end')!.parentElement!;
  runtime.set({ ...config, loop: true, contentMode: 'switch', anchors: [config.anchors[0], { ...config.anchors[1], time: 5 }] }); tick();
  expect(canvas.closest('[data-scene-video-backdrop]')).not.toBeNull();
  expect(first.parentElement!.style.display).toBe('flow-root');
  try {
    await runtime.play(); tick(100);
    expect(video.loop).toBe(true);
    expect(canvas.closest('[data-scene-video-backdrop]')).toBeNull();
    expect(first.parentElement!.style.display).toBe('contents');
    expect(first.style.position).toBe('absolute');
    expect(first.style.top).toBe('0px');
    expect(first.style.visibility).toBe('visible');
    video.currentTime = 5; tick(200);
    expect(last.style.top).toBe('0px');
    expect(last.style.visibility).toBe('visible');
    expect(last.inert).toBeFalsy();
    expect(first.inert).toBeTruthy();
    runtime.preview(null); tick(300);
    expect(canvas.closest('[data-scene-video-backdrop]')).not.toBeNull();
    expect(first.parentElement!.style.display).toBe('flow-root');
  } finally { runtime.dispose(); }
});

it('renders native HTML video without a WebGL mesh and disposes it with the runtime', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, scene, cube, config } = setup();
  bindPlayer(runtime);
  try {
    runtime.set({ ...config, autoplay: true, useWebGL: false }); tick(); await Promise.resolve();
    const video = videos.at(-1)!;
    expect(play).toHaveBeenCalledOnce();
    expect(video.isConnected).toBe(true);
    expect(video.style.objectFit).toBe('cover');
    expect(scene.children).toEqual([cube]);
    expect(runtime.status()).toMatchObject({ native: true });
    expect(runtime.get()!.useWebGL).toBe(false);
    runtime.dispose();
    expect(video.isConnected).toBe(false);
  } finally { runtime.dispose(); }
});

it('caps native forward seeks to the source FPS without rewinding scroll progress', () => {
  const { runtime, config } = setup();
  try {
    runtime.set({ ...config, useWebGL: false, sourceFps: 24, smoothingMs: 0 }); tick();
    const video = videos.at(-1)!;
    const samples: { now: number; target: number; current: number }[] = [];
    for (let now = 0; now <= 100; now += 10) {
      scroll = now * 10; window.dispatchEvent(new Event('scroll')); tick(now);
      samples.push({ now, target: runtime.status().target, current: video.currentTime });
    }
    const firstSeek = samples.find(sample => sample.now === 10)!.current;
    expect(firstSeek).toBeGreaterThan(0);
    for (const now of [20, 30, 40, 50]) expect(samples.find(sample => sample.now === now)!.current).toBe(firstSeek);
    expect(samples.find(sample => sample.now === 60)!.current).toBeGreaterThan(firstSeek);
    for (let index = 1; index < samples.length; index++) {
      expect(samples[index].target).toBeGreaterThanOrEqual(samples[index - 1].target);
      expect(samples[index].current).toBeGreaterThanOrEqual(samples[index - 1].current);
    }
  } finally { runtime.dispose(); }
});

it('plays catch-up video at a capped rate and resets it on each anchor', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, catchUpRate: 2, resetOnAnchor: true, smoothingMs: 0 }); tick();
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(play).toHaveBeenCalledOnce();
    expect(video.playbackRate).toBe(2);
    video.currentTime = 7;
    scroll = 3000; window.dispatchEvent(new Event('scroll')); tick(132);
    expect(video.currentTime).toBe(10);
    expect(play).toHaveBeenCalledOnce();
  } finally { runtime.dispose(); }
});

it('does not rewind or restart forward playback for an anchor already passed by the video', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, resetOnAnchor: true, smoothingMs: 0, contentSmoothingMs: 0,
      anchors: [config.anchors[0], { ...config.anchors[1], time: 5 }] });
    tick();
    scroll = 600; window.dispatchEvent(new Event('scroll')); tick(50); await Promise.resolve();
    expect(runtime.status().playing).toBe(true);
    expect(play).toHaveBeenCalledOnce();

    video.currentTime = 5.5;
    scroll = 3300; window.dispatchEvent(new Event('scroll')); tick(100);

    expect(runtime.status().target).toBe(6);
    expect(video.currentTime).toBe(5.5);
    expect(play).toHaveBeenCalledOnce();
    expect(runtime.status().playing).toBe(true);
  } finally { runtime.dispose(); }
});

it('brakes ongoing forward playback before starting sequential reverse frames', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, catchUpRate: 2, smoothingMs: 0, contentSmoothingMs: 0 }); tick();
    scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(100); await Promise.resolve();
    expect(runtime.status().playing).toBe(true);

    video.currentTime = 7.8; scroll = 2100; window.dispatchEvent(new Event('scroll')); tick(116);
    expect(runtime.status().playing).toBe(true);
    scroll = 2000; window.dispatchEvent(new Event('scroll')); tick(196);
    expect(video.playbackRate).toBeLessThan(2);

    video.currentTime = 8; scroll = 1900; window.dispatchEvent(new Event('scroll')); tick(316);
    expect(runtime.status().playing).toBe(false);
    tick(416);
    expect(video.currentTime).toBeLessThan(8);
    expect(play).toHaveBeenCalledOnce();
  } finally { runtime.dispose(); }
});

it('preserves reverse direction across a layout resize without starting forward playback', () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, smoothingMs: 0, contentSmoothingMs: 0 }); tick();
    video.currentTime = 10; scroll = 3300; window.dispatchEvent(new Event('scroll')); tick(50);
    video.currentTime = 6; scroll = 2100; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(play).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('resize')); tick(200);
    const after = video.currentTime;
    expect(after).toBeLessThanOrEqual(6);
    tick(300); expect(video.currentTime).toBe(after);
    expect(play).not.toHaveBeenCalled();
    expect(runtime.status().playing).toBe(false);
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(400); tick(500);
    expect(video.currentTime).toBeLessThan(after);
  } finally { runtime.dispose(); }
});

it('does not rebuild scroll layout when mobile browser chrome changes only viewport height', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.stubGlobal('innerWidth', 390); vi.stubGlobal('innerHeight', 800);
  const { runtime, config, video } = setup();
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, catchUpRate: 2, smoothingMs: 1000, contentSmoothingMs: 0 }); tick();
    scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(100); tick(1100); await Promise.resolve();
    video.currentTime = 7.8; scroll = 2100; window.dispatchEvent(new Event('scroll')); tick(1116);
    const before = runtime.status().target;
    expect(before).toBeGreaterThan(7);

    vi.stubGlobal('innerHeight', 700); window.dispatchEvent(new Event('resize')); tick(1132);
    expect(runtime.status().target).toBeGreaterThan(7);
    expect(runtime.status().target).toBeLessThan(before);
    expect(play).toHaveBeenCalledOnce();
  } finally { runtime.dispose(); }
});

it('rejects a late decoded frame ahead of the last known reverse frame', () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video, wake } = setup();
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  const decoder = mockSlowDecoder(video);
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, smoothingMs: 0, contentSmoothingMs: 0 }); tick();
    video.currentTime = 8; Object.assign(video, { seeking: false });
    scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(50);
    scroll = 2100; window.dispatchEvent(new Event('scroll')); tick(100);
    scroll = 2000; window.dispatchEvent(new Event('scroll')); tick(150);
    scroll = 1900; window.dispatchEvent(new Event('scroll')); tick(300); tick(400);
    expect(decoder.seeks).toHaveLength(2);
    expect(decoder.seeks[1]).toBeCloseTo(7.9);
    wake.mockClear();

    video.currentTime = 9; Object.assign(video, { seeking: false });
    video.dispatchEvent(new Event('seeked'));
    expect(video.currentTime).toBe(8);
    expect(wake).not.toHaveBeenCalled();
    Object.assign(video, { seeking: false }); video.dispatchEvent(new Event('seeked'));
    expect(wake).toHaveBeenCalledOnce();
  } finally { runtime.dispose(); }
});

it('uses a crossed anchor as the reverse origin without chasing the absolute target afterward', () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, resetOnAnchor: true, smoothingMs: 0, contentSmoothingMs: 0,
      anchors: [config.anchors[0], { ...config.anchors[1], time: 5 }] });
    tick();
    video.currentTime = 10; scroll = 3300; window.dispatchEvent(new Event('scroll')); tick(50);
    expect(play).not.toHaveBeenCalled();

    video.currentTime = 8; scroll = 600; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(runtime.status().target).toBe(1);
    expect(video.currentTime).toBe(5);
    tick(200); expect(video.currentTime).toBeCloseTo(4.9);
    tick(300); expect(video.currentTime).toBeCloseTo(4.9);
    expect(play).not.toHaveBeenCalled();
  } finally { runtime.dispose(); }
});

it('continues reverse to video start after fast scroll reaches the page top', () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  try {
    scroll = 3300;
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, catchUpRate: 2, sourceFps: 24, smoothingMs: 0, contentSmoothingMs: 0 });
    tick(); video.currentTime = 10;
    scroll = 0; window.dispatchEvent(new Event('scroll')); tick(100);
    for (let now = 200; now <= 6000; now += 100) tick(now);
    expect(video.currentTime).toBeCloseTo(0, 8);
    expect(play).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  } finally { runtime.dispose(); }
});

it('finishes reverse to video start at the page top when forward playback ends during braking', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, catchUpRate: 2, sourceFps: 24, smoothingMs: 0, contentSmoothingMs: 0 }); tick();
    video.currentTime = 9.8;
    scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(50); await Promise.resolve();
    expect(runtime.status().playing).toBe(true);

    scroll = 0; window.dispatchEvent(new Event('scroll')); tick(100);
    // Native playback reaches the end before the 200 ms direction change completes.
    video.currentTime = 10; tick(150);
    for (let now = 200; now <= 6500; now += 50) tick(now);

    expect(video.currentTime, 'At the page top, a pending reverse must continue to time 0 after forward playback ends').toBeCloseTo(0, 8);
    expect(runtime.status().playing).toBe(false);
    expect(frames.size).toBe(0);
  } finally { runtime.dispose(); }
});

it('continues reverse to video start when top overscroll bounces back to zero', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  try {
    scroll = 3300;
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, catchUpRate: 2, sourceFps: 24, smoothingMs: 0, contentSmoothingMs: 0 });
    tick(); video.currentTime = 8;
    scroll = -20; window.dispatchEvent(new Event('scroll')); tick(100); tick(150);
    expect(video.currentTime).toBeLessThan(8);

    // Returning from negative overscroll is a boundary bounce, not forward input.
    scroll = 0; window.dispatchEvent(new Event('scroll')); tick(200);
    for (let now = 250; now <= 6500; now += 50) { tick(now); await Promise.resolve(); }

    expect(video.currentTime, 'Returning from negative scrollY to 0 must preserve reverse catch-up until time 0').toBeCloseTo(0, 8);
    expect(play).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  } finally { runtime.dispose(); }
});

it('continues to video end when fast scroll stops at the bottom with playback behind', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 4000 });
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, catchUpRate: 2, sourceFps: 24, smoothingMs: 0, contentSmoothingMs: 0 }); tick();
    video.currentTime = 8; scroll = 3199.5; window.dispatchEvent(new Event('scroll')); tick(100); await Promise.resolve();
    expect(play).toHaveBeenCalledOnce();
    expect(video.playbackRate).toBe(2);
    video.currentTime = 9.8; tick(5000);
    expect(runtime.status().playing).toBe(true);
    video.currentTime = 10; tick(5100);
    expect(video.currentTime).toBe(10);
    expect(runtime.status().playing).toBe(false);
    expect(frames.size).toBe(0);
  } finally { runtime.dispose(); delete (document.documentElement as any).scrollHeight; }
});

it.each([
  { position: 1000.5, endTime: 0 },
  { position: 600, endTime: 0 },
  { position: 3999.5, endTime: 10 },
  { position: 4500, endTime: 10 },
].flatMap(test => [false, true].map(nested => ({ ...test, nested }))))(
  'finishes catch-up to $endTime at block position $position (nested scroller: $nested)',
  async ({ position, endTime, nested }) => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(10000);
    const { runtime, config, video } = setup();
    try {
      runtime.enable(false);
      const start = document.querySelector<HTMLElement>('#start')!, end = document.querySelector<HTMLElement>('#end')!;
      const scroller = start.closest('[data-component-scroll-zone]')!.parentElement!;
      if (nested) {
        scroller.id = 'scroll'; scroller.style.overflowY = 'auto';
        Object.defineProperties(scroller, { clientHeight: { value: 400 }, scrollHeight: { value: 10000 } });
        vi.spyOn(scroller, 'scrollTop', 'get').mockImplementation(() => scroll);
        vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ top: 80 } as DOMRect);
      }
      const viewportTop = nested ? 80 : 0;
      vi.mocked(start.getBoundingClientRect).mockImplementation(() => ({ top: viewportTop + 1000 - scroll } as DOMRect));
      vi.mocked(end.getBoundingClientRect).mockImplementation(() => ({ top: viewportTop + 4000 - scroll } as DOMRect));
      scroll = 2500;
      runtime.set({ ...config, scrollContainer: nested ? '#scroll' : '', catchUp: true, reverseCatchUp: true, catchUpRate: 2, sourceFps: 24, smoothingMs: 0, contentSmoothingMs: 0 });
      runtime.enable(true); tick(); video.currentTime = 5;
      scroll = position; (nested ? scroller : window).dispatchEvent(new Event('scroll')); tick(100); await Promise.resolve();
      for (let now = 150; now <= 3500; now += 50) {
        // jsdom does not advance native playback; emulate it only while playing.
        if (runtime.status().playing) video.currentTime = Math.min(10, video.currentTime + video.playbackRate * .05);
        tick(now); await Promise.resolve();
      }
      expect(runtime.status().error).toBe('');
      expect(video.currentTime).toBeCloseTo(endTime, 8);
      expect(runtime.status().playing).toBe(false);
      expect(frames.size).toBe(0);
    } finally { runtime.dispose(); }
  },
);

it.each([
  { position: 0, currentTime: 2.005, endpoint: 2 },
  { position: 4000, currentTime: 7.995, endpoint: 8 },
])('settles exactly at trimmed endpoint $endpoint beyond the block', ({ position, currentTime, endpoint }) => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(10000);
  const { runtime, config, video } = setup();
  try {
    scroll = 1500;
    runtime.set({ ...config, start: 2, end: 8, catchUp: true, reverseCatchUp: true, smoothingMs: 0, contentSmoothingMs: 0,
      anchors: [{ ...config.anchors[0], time: 2 }, { ...config.anchors[1], time: 5 }] }); tick();
    video.currentTime = currentTime;
    scroll = position; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(video.currentTime).toBe(endpoint);
    expect(play).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  } finally { runtime.dispose(); }
});

it('resumes scroll direction when returning inside the block before catch-up finishes', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(10000);
  const { runtime, config, video } = setup();
  try {
    scroll = 1500;
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, smoothingMs: 0, contentSmoothingMs: 0 }); tick();
    video.currentTime = 5;
    scroll = 3500; window.dispatchEvent(new Event('scroll')); tick(100); await Promise.resolve();
    tick(500); expect(runtime.status().playing).toBe(true);
    scroll = 2500; window.dispatchEvent(new Event('scroll')); tick(550);
    scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(700);
    tick(750); tick(800);
    expect(runtime.status().playing).toBe(false);
    expect(video.currentTime).toBeLessThan(5);
    const stopped = video.currentTime;
    tick(1000); tick(2000);
    expect(video.currentTime).toBe(stopped);
    expect(frames.size).toBe(0);
  } finally { runtime.dispose(); }
});

it.each([undefined, false, true])('handles reverse anchor crossings with reverseCatchUp=%s', async reverseCatchUp => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  try {
    runtime.set({ ...config, catchUp: true, catchUpRate: 2, resetOnAnchor: true, reverseCatchUp, smoothingMs: 0,
      anchors: [config.anchors[0], { ...config.anchors[1], time: 5 }] });
    tick();
    scroll = 3300; window.dispatchEvent(new Event('scroll')); tick(100);
    await Promise.resolve();
    expect(video.currentTime).toBe(5); // Forward crossings still reset to the anchor.
    expect(runtime.status().target).toBe(6);
    video.currentTime = 6;
    play.mockClear();
    scroll = 1200; window.dispatchEvent(new Event('scroll')); tick(200);
    expect(runtime.status().target).toBe(2);
    if (!reverseCatchUp) {
      expect(video.currentTime).toBe(0);
      expect(play).toHaveBeenCalledOnce(); // Existing behavior replays the previous section forward.
      expect(video.playbackRate).toBe(2);
    } else {
      expect(video.currentTime).toBe(5);
      expect(runtime.status().playing).toBe(false);
      tick(300); expect(video.currentTime).toBeCloseTo(4.8);
      tick(400); expect(video.currentTime).toBeCloseTo(4.8);
      tick(2200); expect(video.currentTime).toBe(4.8);
      tick(2300); expect(video.currentTime).toBe(4.8);
      expect(play).not.toHaveBeenCalled();
      expect(frames.size).toBe(0);
      scroll = 3300; window.dispatchEvent(new Event('scroll')); tick(2400);
      expect(video.currentTime).toBe(5);
      expect(play).toHaveBeenCalledOnce();
    }
  } finally { runtime.dispose(); }
});

it('fast reverse across multiple anchors uses the nearest boundary without chasing the latest target', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  const middle = document.createElement('section'); middle.id = 'middle';
  const middleFixture = document.createElement('div'); middleFixture.append(middle); addComponentZoneFixtures(middleFixture);
  document.querySelector('#end')!.closest('[data-component-scroll-zone]')!.before(middleFixture.firstElementChild!);
  vi.spyOn(middle, 'getBoundingClientRect').mockImplementation(() => ({ top: 1500 - scroll } as DOMRect));
  try {
    runtime.set({ ...config, catchUp: true, catchUpRate: 2, resetOnAnchor: true, reverseCatchUp: true, smoothingMs: 0, contentSmoothingMs: 0,
      anchors: [config.anchors[0], { ...config.anchors[1], id: 'middle', selector: '#middle', time: 5 }, config.anchors[1]] });
    tick();
    scroll = 3300; window.dispatchEvent(new Event('scroll')); tick(100); await Promise.resolve();
    video.currentTime = 9; play.mockClear();
    scroll = 1200; window.dispatchEvent(new Event('scroll')); tick(200);
    expect(runtime.status().target).toBe(4);
    expect(video.currentTime).toBe(5);
    tick(300); expect(video.currentTime).toBeCloseTo(4.8);
    tick(400); expect(video.currentTime).toBeCloseTo(4.8);
    tick(2200); expect(video.currentTime).toBe(4.8);
    tick(2300); expect(video.currentTime).toBe(4.8);
    expect(play).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  } finally { runtime.dispose(); }
});

it.each([true, false])('waits for reverse decoding and resumes only on fresh forward input (WebGL=%s)', async useWebGL => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config } = setup();
  try {
    scroll = 2400;
    runtime.set({ ...config, useWebGL, catchUp: true, reverseCatchUp: true, sourceFps: 24, smoothingMs: 0, contentSmoothingMs: 0 });
    const video = videos.at(-1)!;
    video.currentTime = 8; tick(-100);
    const decoder = mockSlowDecoder(video);
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(0); tick(50);
    expect(decoder.seeks).toHaveLength(1);
    expect(decoder.seeks[0]).toBeCloseTo(8 - 1 / 24);
    for (let now = 60; now <= 200; now += 10) {
      scroll = 900; window.dispatchEvent(new Event('scroll')); tick(now);
    }
    expect(runtime.status().target).toBe(3);
    expect(decoder.seeks).toHaveLength(1); // Never cancel a pending decode with another seek.
    decoder.complete(); tick(250);
    expect(decoder.seeks).toHaveLength(1);
    expect(video.currentTime).toBeCloseTo(8 - 1 / 24);
    scroll = 2700; window.dispatchEvent(new Event('scroll')); tick(300); await Promise.resolve();
    expect(play).toHaveBeenCalledOnce();
    expect(runtime.status()).toMatchObject({ playing: true, target: 9, error: '' });
    expect(decoder.seeks).toHaveLength(1);
  } finally { runtime.dispose(); }
  expect(frames.size).toBe(0);
});

it.each([
  { sourceFps: 24, rate: 1, refresh: 60, expectedFps: 24 },
  { sourceFps: 24, rate: 2, refresh: 60, expectedFps: 48 },
  { sourceFps: 24, rate: .5, refresh: 120, expectedFps: 12 },
  { sourceFps: 30, rate: 1, refresh: 60, expectedFps: 30 },
  { sourceFps: 60, rate: 1, refresh: 120, expectedFps: 60 },
  { sourceFps: 24, rate: 2, refresh: 60, expectedFps: 20, customFps: 20 },
])('maintains reverse cadence through seeked at $expectedFps FPS ($sourceFps source, $rate x, $refresh Hz)', ({ sourceFps, rate, refresh, expectedFps, customFps }) => {
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, catchUpRate: rate, sourceFps,
      renderFpsMode: customFps ? 'custom' : 'video', customFps, smoothingMs: 0, contentSmoothingMs: 0 });
    video.currentTime = 8; scroll = 2400; tick(-100);
    const decoder = mockSlowDecoder(video);
    scroll = 2300; window.dispatchEvent(new Event('scroll')); tick(0);
    // Complete decoding between RAFs, within the frame budget. Deliver an actual
    // seeked event; a synchronous currentTime mock hides the timing reset bug.
    for (let i = 1; i <= refresh; i++) {
      if (video.seeking) decoder.complete();
      scroll -= 1; window.dispatchEvent(new Event('scroll')); tick(i * 1000 / refresh);
    }
    expect(decoder.seeks).toHaveLength(expectedFps);
    expect(video.currentTime).toBeCloseTo(8 - rate, 6);
    // Each seek must select a different source frame, including half speed.
    expect(new Set(decoder.seeks.map(time => Math.round(time * sourceFps))).size).toBe(expectedFps);
  } finally { runtime.dispose(); }
});

it('accumulates reverse progress at 120 Hz and limits seeks to the video frame rate', () => {
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, catchUpRate: .5, sourceFps: 24, smoothingMs: 0, contentSmoothingMs: 0 });
    video.currentTime = 8; scroll = 2400; tick(-100);
    const seek = vi.spyOn(video, 'currentTime', 'set');
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(0);
    for (let i = 1; i <= 120; i++) {
      scroll -= 1; window.dispatchEvent(new Event('scroll')); tick(i * 1000 / 120);
    }
    expect(video.currentTime).toBeCloseTo(7.5, 1);
    expect(seek.mock.calls.length).toBeLessThanOrEqual(24);
    expect(seek.mock.calls.length).toBeGreaterThan(0);
  } finally { runtime.dispose(); }
});

it('includes slow decoding in reverse time without interrupting the pending seek', () => {
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, sourceFps: 30, contentSmoothingMs: 0 });
    video.currentTime = 8; scroll = 2400; tick(-100);
    const decoder = mockSlowDecoder(video);
    scroll = 2300; window.dispatchEvent(new Event('scroll')); tick(0); tick(100 / 3);
    for (let now = 50; now <= 200; now += 50) {
      scroll -= 1; window.dispatchEvent(new Event('scroll')); tick(now);
    }
    expect(decoder.seeks).toHaveLength(1);
    decoder.complete(); tick(200);
    expect(decoder.seeks).toHaveLength(2);
    expect(video.currentTime).toBeCloseTo(7.8);
  } finally { runtime.dispose(); }
});

it.each([false, true])('holds the accepted reverse image through stale compositor frames (WebGL=%s)', useWebGL => {
  const { runtime, config, scene } = setup();
  bindPlayer(runtime);
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  const callbacks = new Map<number, VideoFrameRequestCallback>(); let nextId = 0;
  try {
    runtime.set({ ...config, useWebGL, catchUp: true, reverseCatchUp: true, sourceFps: 24, contentSmoothingMs: 0 });
    const video = videos.at(-1)!;
    Object.defineProperties(video, { videoWidth: { value: 640 }, videoHeight: { value: 360 } });
    video.requestVideoFrameCallback = vi.fn(fn => { callbacks.set(++nextId, fn); return nextId; });
    video.cancelVideoFrameCallback = vi.fn(id => { callbacks.delete(id); });
    const presented = (mediaTime: number) => {
      const pending = [...callbacks.values()]; callbacks.clear();
      pending.forEach(fn => fn(100, { mediaTime } as VideoFrameCallbackMetadata));
    };
    video.currentTime = 8; scroll = 2400; tick(-100);
    const decoder = mockSlowDecoder(video);
    scroll = 2300; window.dispatchEvent(new Event('scroll')); tick(0); tick(50);
    expect(decoder.seeks).toHaveLength(1);
    expect(drawImage).toHaveBeenCalledOnce();
    const surface = useWebGL
      ? (scene.children.find(child => (child as THREE.Mesh).renderOrder === 100000) as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>).material.map!.image
      : document.querySelector('canvas[data-scene-video-backdrop="reverse"]');
    expect(surface).toBeInstanceOf(HTMLCanvasElement);
    if (!useWebGL) expect(video.nextElementSibling).toBe(surface);
    decoder.complete(); presented(8.1);
    scroll -= 1; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(decoder.seeks).toHaveLength(1); // seeked alone cannot release the next request.
    expect(drawImage).toHaveBeenCalledOnce(); // Future pixels never reach the visible surface.
    presented(8 - 1 / 24);
    expect(drawImage).toHaveBeenCalledTimes(2);
    // A late seeked can arrive before the next RAF updates the runtime clock.
    // Restore the newly accepted frame, not the older reverse origin at 8.
    video.currentTime = 9; decoder.complete();
    expect(video.currentTime).toBeCloseTo(8 - 1 / 24);
    decoder.complete();
    tick(110); tick(160); expect(decoder.seeks).toHaveLength(4);
    runtime.enable(false);
    expect(document.querySelector('canvas[data-scene-video-backdrop="reverse"]')).toBeNull();
    expect(callbacks.size).toBe(0);
  } finally { runtime.dispose(); }
});

it('starts a fresh reverse clock after scrolling has stopped', () => {
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, sourceFps: 30, contentSmoothingMs: 0 });
    video.currentTime = 8; scroll = 2400; tick(-100);
    const decoder = mockSlowDecoder(video);
    scroll = 2300; window.dispatchEvent(new Event('scroll')); tick(0); tick(100 / 3);
    decoder.complete(); tick(200);
    expect(frames.size).toBe(0);
    scroll = 2200; window.dispatchEvent(new Event('scroll')); tick(2000);
    expect(decoder.seeks).toHaveLength(1);
    tick(2000 + 100 / 3);
    expect(decoder.seeks).toHaveLength(2);
    expect(video.currentTime).toBeCloseTo(8 - 2 / 30);
  } finally { runtime.dispose(); }
});

it('keeps requesting decoded frames after reverse catch-up switches to forward playback', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video, wake } = setup();
  const decodedFrames = new Map<number, VideoFrameRequestCallback>();
  let frameId = 0;
  video.requestVideoFrameCallback = vi.fn(callback => { decodedFrames.set(++frameId, callback); return frameId; });
  video.cancelVideoFrameCallback = vi.fn(handle => { decodedFrames.delete(handle); });
  const decodedFrame = (now: number) => {
    const callbacks = [...decodedFrames.values()]; decodedFrames.clear();
    callbacks.forEach(callback => callback(now, { mediaTime: video.currentTime } as VideoFrameCallbackMetadata));
  };
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, smoothingMs: 0, contentSmoothingMs: 0 });
    video.currentTime = 8; scroll = 2400; tick(-100);
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(0); tick(100);
    expect(video.currentTime).toBeCloseTo(7.9);
    scroll = 2700; window.dispatchEvent(new Event('scroll')); tick(200);
    scroll = 2800; window.dispatchEvent(new Event('scroll')); tick(400); await Promise.resolve();
    expect(decodedFrames.size).toBe(1);
    wake.mockClear();
    video.currentTime = 8.5; decodedFrame(416);
    expect(wake).toHaveBeenCalled();
    expect(decodedFrames.size).toBe(1);
    video.currentTime = 9; decodedFrame(600);
    expect(runtime.status().playing).toBe(false);
    expect(decodedFrames.size).toBe(0);
  } finally { runtime.dispose(); }
  expect(decodedFrames.size).toBe(0);
});

it('defers anchor resets until the pending reverse frame is decoded and uses the latest target', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, resetOnAnchor: true, sourceFps: 24, smoothingMs: 0, contentSmoothingMs: 0 });
    scroll = 2400; tick(); video.currentTime = 8;
    const decoder = mockSlowDecoder(video);
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(100); tick(150);
    expect(decoder.seeks).toHaveLength(1);
    scroll = 3000; window.dispatchEvent(new Event('scroll')); tick(200);
    expect(decoder.seeks).toHaveLength(1);
    scroll = 2700; window.dispatchEvent(new Event('scroll')); tick(250);
    scroll = 2701; window.dispatchEvent(new Event('scroll')); tick(350);
    scroll = 2702; window.dispatchEvent(new Event('scroll')); tick(500);
    decoder.complete(); tick(550); await Promise.resolve();
    expect(decoder.seeks).toHaveLength(1); // The abandoned anchor at 10 seconds must not reset the video.
    expect(runtime.status().playing).toBe(true);
    expect(runtime.status().target).toBeCloseTo(9, 1);
    expect(play).toHaveBeenCalledOnce();
  } finally { runtime.dispose(); }
});

it('repeats the chosen video range only when the optional loop setting is enabled', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, autoplay: true, loop: true, end: 8 }); tick(); await Promise.resolve();
    expect(video.loop).toBe(true);
    video.currentTime = 8; tick(100);
    expect(video.currentTime).toBe(0); expect(runtime.status().playing).toBe(true);
  } finally { runtime.dispose(); }
});

it('resets the visible overlay immediately when native video looping wraps time', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  bindPlayer(runtime);
  const first = document.querySelector('#start')!.parentElement!, last = document.querySelector('#end')!.parentElement!;
  try {
    runtime.set({ ...config, autoplay: true, loop: true, contentSmoothingMs: 160, contentMode: 'switch',
      anchors: [config.anchors[0], { ...config.anchors[1], time: 5 }] }); tick(); await Promise.resolve();
    video.currentTime = 5; tick(100); tick(116); tick(2000);
    expect(first.style.visibility).toBe('hidden');
    expect(last.style.visibility).toBe('visible');
    video.currentTime = .2; tick(2016);
    expect(first.style.visibility).toBe('visible');
    expect(last.style.visibility).toBe('hidden');
  } finally { runtime.dispose(); }
});

it('restores scroll control when autoplay is turned off', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const { runtime, config, video } = setup();
  bindPlayer(runtime);
  try {
    runtime.set({ ...config, autoplay: true }); tick(); await Promise.resolve();
    expect(document.querySelector('[data-scene-video-section]')).not.toBeNull();
    scroll = 1500;
    runtime.set({ ...config, autoplay: false }); tick(100);
    expect(runtime.status().playing).toBe(false); expect(video.loop).toBe(false);
    expect(video.currentTime).toBe(5);
    expect(document.querySelector('[data-scene-video-section]')).not.toBeNull();
  } finally { runtime.dispose(); }
});

it('ignores a pending autoplay rejection after the runtime is disabled', async () => {
  let reject!: (error: Error) => void;
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => new Promise((_resolve, no) => { reject = no; }));
  const runtime = createVideoRuntime(new THREE.Scene(), vi.fn());
  try {
    runtime.set({ ...createVideo('/video.mp4', 'Video', 10), autoplay: true }); tick();
    runtime.enable(false); reject(new Error('interrupted')); await Promise.resolve();
    expect(runtime.status()).toMatchObject({ playing: false, error: '' });
    expect(frames.size).toBe(0);
  } finally { runtime.dispose(); }
});

it('invalidates pending play when the direction change finishes even while decoding', async () => {
  let reject!: (error: Error) => void;
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => new Promise((_yes, no) => { reject = no; }));
  const { runtime, config, video } = setup();
  try {
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, contentSmoothingMs: 0 }); tick();
    scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(runtime.status().playing).toBe(true);
    video.currentTime = 6; Object.assign(video, { seeking: true });
    scroll = 900; window.dispatchEvent(new Event('scroll')); tick(200);
    scroll = 800; window.dispatchEvent(new Event('scroll')); tick(400);
    expect(runtime.status().playing).toBe(false);
    reject(new Error('old play failed')); await Promise.resolve();
    expect(runtime.status().error).toBe('');
  } finally { runtime.dispose(); }
});

it('ignores a queued RAF from a previous playback session after re-enabling', () => {
  const { runtime, wake } = setup();
  window.dispatchEvent(new Event('scroll'));
  const stale = [...frames.values()][0];
  runtime.enable(false); runtime.enable(true);
  const listener = vi.fn(); runtime.subscribe(listener); wake.mockClear();
  stale(100);
  expect(listener).not.toHaveBeenCalled();
  expect(wake).not.toHaveBeenCalled();
  runtime.dispose(); expect(frames.size).toBe(0);
});

it.each(['seeked', 'loadedmetadata', 'error'])('ignores a queued %s handler from a replaced media element', eventType => {
  const handlers: EventListener[] = [], add = HTMLMediaElement.prototype.addEventListener;
  vi.spyOn(HTMLMediaElement.prototype, 'addEventListener').mockImplementation(function (type, listener, options) {
    if (type === eventType) handlers.push(listener as EventListener);
    return add.call(this, type, listener, options);
  });
  const { runtime, config, video, wake } = setup();
  const stale = handlers[0];
  runtime.set({ ...config, src: '/new.mp4' }); tick();
  const listener = vi.fn(); runtime.subscribe(listener); wake.mockClear();
  const event = new Event(eventType); Object.defineProperty(event, 'currentTarget', { value: video });
  stale(event);
  expect(listener).not.toHaveBeenCalled();
  expect(wake).not.toHaveBeenCalled();
  expect(runtime.status().error).toBe('');
  expect(frames.size).toBe(0);
  runtime.dispose();
});

it.each([0, 160])('uses one scroll clock while decoding is delayed (text smoothing=%i)', contentSmoothingMs => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const { runtime, config, video } = setup();
  runtime.set({ ...config, contentSmoothingMs }); tick();
  const viewport = document.querySelector('#start')!.parentElement!;
  Object.defineProperties(viewport, { clientHeight: { value: 800 }, scrollHeight: { value: 2000 } });
  try {
    Object.assign(video, { seeking: true });
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(100); tick(116); tick(2000);
    expect(video.currentTime).toBe(0);
    expect(viewport.scrollTop).toBe(1000);
    // A stale ready frame must not send the text back to an older position.
    video.currentTime = 1; Object.assign(video, { seeking: false });
    const before = viewport.scrollTop;
    video.dispatchEvent(new Event('seeked'));
    expect(viewport.scrollTop).toBe(before);
    tick(2016); expect(viewport.scrollTop).toBe(1000);
    Object.assign(video, { seeking: true });
    scroll = 600; window.dispatchEvent(new Event('scroll')); tick(2100); tick(2116); tick(4000);
    expect(viewport.scrollTop).toBe(400);
    video.currentTime = 8; Object.assign(video, { seeking: false });
    video.dispatchEvent(new Event('seeked')); tick(4016);
    expect(viewport.scrollTop).toBe(400);
  } finally { runtime.dispose(); }
});

it('smooths scroll-driven content in RAF frames, reverses and stops the loop once settled', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const { runtime, video } = setup();
  const viewport = document.querySelector('#start')!.parentElement!;
  Object.defineProperties(viewport, { clientHeight: { value: 800 }, scrollHeight: { value: 2000 } });
  try {
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(100);
    video.dispatchEvent(new Event('seeked'));
    expect(viewport.scrollTop).toBe(0);
    tick(116); tick(132);
    expect(viewport.scrollTop).toBeGreaterThan(0); expect(viewport.scrollTop).toBeLessThan(1000);
    tick(2000); expect(viewport.scrollTop).toBe(1000); expect(frames.size).toBe(0);
    scroll = 300; window.dispatchEvent(new Event('scroll')); tick(2100);
    video.dispatchEvent(new Event('seeked')); tick(2116); tick(2132);
    expect(viewport.scrollTop).toBeGreaterThan(200); expect(viewport.scrollTop).toBeLessThan(1000);
    tick(4000); expect(viewport.scrollTop).toBe(200); expect(frames.size).toBe(0);
    scroll = 1800; window.dispatchEvent(new Event('scroll')); tick(4100);
    video.dispatchEvent(new Event('seeked')); expect(frames.size).toBe(1);
  } finally { runtime.dispose(); }
  expect(frames.size).toBe(0);
});
it('coalesces scroll seeks, retains only the newest target, supports reverse and restores the scene', () => {
  const { runtime, cube, video } = setup();
  const restore = runtime.apply(); expect(cube.visible).toBe(false); restore?.(); expect(cube.visible).toBe(true);
  for (let i = 0; i < 100; i++) { scroll = 1500; window.dispatchEvent(new Event('scroll')); }
  expect(frames.size).toBe(1); tick(100); expect(video.currentTime).toBe(5);
  Object.assign(video, { seeking: true }); scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(200);
  scroll = 600; window.dispatchEvent(new Event('scroll')); tick(300); expect(video.currentTime).toBe(5);
  Object.assign(video, { seeking: false }); video.dispatchEvent(new Event('seeked')); expect(video.currentTime).toBe(2);
  runtime.preview(9); tick(400); expect(video.currentTime).toBe(9);
  runtime.preview(null); tick(450); expect(video.currentTime).toBe(2);
  runtime.dispose(); expect(frames.size).toBe(0); expect(video.hasAttribute('src')).toBe(false);
  window.dispatchEvent(new Event('scroll')); expect(frames.size).toBe(0);
  expect(document.querySelector<HTMLElement>('#start')!.style.height).toBe('');
});
it.each([false, true])('updates names and shared navigation speed without resetting time, preview, playback, or section styles (preview=%s)', previewMode => {
  const { runtime, config, video } = setup();
  scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(100);
  if (previewMode) { runtime.preview(7); tick(200); }
  const before = runtime.status(), currentTime = video.currentTime;
  const track = document.querySelector<HTMLElement>('[data-scene-video-section]')!;
  const viewport = track.parentElement!.querySelector<HTMLElement>('[data-scene-video-window]')!;
  const trackStyle = track.getAttribute('style'), viewportStyle = viewport.getAttribute('style');
  const pause = vi.spyOn(video, 'pause');
  runtime.set({ ...config, name: 'Renamed video', navigationSpeed: 900, anchors: config.anchors.map(anchor => ({ ...anchor, name: `Renamed ${anchor.id}` })) });
  expect(runtime.get()).toMatchObject({ name: 'Renamed video', navigationSpeed: 900, anchors: config.anchors.map(anchor => ({ id: anchor.id, name: `Renamed ${anchor.id}` })) });
  expect(runtime.status().target).toBe(before.target);
  expect(runtime.status().preview).toBe(before.preview);
  expect(video.currentTime).toBe(currentTime);
  expect(pause).not.toHaveBeenCalled();
  expect(track.getAttribute('style')).toBe(trackStyle);
  expect(viewport.getAttribute('style')).toBe(viewportStyle);
  runtime.dispose();
});
it('does not recreate textures for settings edits, but disposes them for replacement and deletion', () => {
  const { runtime, scene, config } = setup();
  const mesh = scene.children.find(c => c instanceof THREE.Mesh && c.renderOrder === 100000) as THREE.Mesh;
  const texture = (mesh.material as THREE.MeshBasicMaterial).map!; const dispose = vi.spyOn(texture, 'dispose');
  runtime.set({ ...config, fit: 'contain' }); tick(); expect(videos).toHaveLength(1); expect(dispose).not.toHaveBeenCalled();
  runtime.set({ ...config, src: '/next.mp4' }); tick(); expect(dispose).toHaveBeenCalledOnce(); expect(videos).toHaveLength(2);
  runtime.set(null); expect(scene.children).toHaveLength(1); expect(runtime.active()).toBe(false); runtime.dispose();
});
it('moves native video with the scroll backdrop and restores its original host on release', () => {
  const { runtime, config } = setup();
  const canvas = bindPlayer(runtime), host = canvas.parentElement!;
  try {
    runtime.set({ ...config, useWebGL: false }); tick();
    const native = videos.at(-1)!;
    expect(native.closest('[data-scene-video-backdrop]')).not.toBeNull();
    expect(native.parentElement).toBe(canvas.parentElement);
    runtime.enable(false);
    expect(native.parentElement).toBe(host);
    expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
  } finally { runtime.dispose(); }
});
it('releases heights when playback is disabled and recalculates at the current position on resize', () => {
  const { runtime, video } = setup(); runtime.enable(false); expect(document.querySelector<HTMLElement>('#start')!.style.height).toBe('');
  runtime.enable(true); scroll = 2100; window.dispatchEvent(new Event('resize')); tick(100); expect(video.currentTime).toBe(7);
  expect(runtime.status().error).toBe(''); runtime.dispose();
});
it('ignores scrolling inside editor panels', () => {
  const { runtime, video } = setup();
  const editor = document.createElement('div'); editor.className = 'scene-editor'; document.body.append(editor);
  scroll = 1000; editor.dispatchEvent(new Event('scroll')); expect(frames.size).toBe(0); expect(video.currentTime).toBe(0); runtime.dispose();
});

it('scrubs using the selected scroll container across component wrappers and resizes', () => {
  const { runtime, config, video } = setup(); runtime.enable(false);
  const start = document.querySelector<HTMLElement>('#start')!, end = document.querySelector<HTMLElement>('#end')!;
  const scroller = start.closest('[data-component-scroll-zone]')!.parentElement!; scroller.id = 'scroll'; scroller.style.overflowY = 'auto';
  Object.defineProperty(scroller, 'clientHeight', { value: 400 });
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ top: 80 } as DOMRect);
  for (const element of [start, end]) { const block = element.closest('[data-component-scroll-zone]')!; const wrapper = document.createElement('div'); block.replaceWith(wrapper); wrapper.append(block); }
  let length = 3600;
  vi.mocked(start.getBoundingClientRect).mockImplementation(() => ({ top: 80 - scroll } as DOMRect));
  vi.mocked(end.getBoundingClientRect).mockImplementation(() => ({ top: 80 + length - scroll } as DOMRect));
  runtime.set({ ...config, scrollContainer: '#scroll' }); runtime.enable(true); tick();
  expect(runtime.status().error).toBe('');
  scroll = 1800; scroller.dispatchEvent(new Event('scroll')); tick(100); expect(video.currentTime).toBe(5);
  length = 4000; window.dispatchEvent(new Event('resize')); tick(200); expect(video.currentTime).toBe(4.5);
  scroll = 800; scroller.dispatchEvent(new Event('scroll')); tick(300); expect(video.currentTime).toBe(2);
  runtime.dispose(); expect(start.style.height).toBe('');
});

it.each([false, true])('smooths scroll in both directions, settles without new events and stops its frame loop (speed mode %s)', useScrollSpeed => {
  const { runtime, video, config } = setup();
  runtime.set({ ...config, smoothingMs: 300, useScrollSpeed }); tick();
  scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(10000); tick(10016);
  expect(video.currentTime).toBeGreaterThan(0); expect(video.currentTime).toBeLessThan(8);
  const before = video.currentTime;
  scroll = 0; window.dispatchEvent(new Event('scroll')); tick(10032);
  expect(video.currentTime).toBeLessThan(before);
  for (let now = 10048; now < 12000 && frames.size; now += 16) tick(now);
  expect(runtime.status().target).toBe(0); expect(video.currentTime).toBeCloseTo(0, 1); expect(frames.size).toBe(0);
  scroll = 3000; window.dispatchEvent(new Event('scroll')); tick(20000);
  Object.assign(video, { seeking: true });
  for (let now = 20016; now < 22000 && frames.size; now += 16) tick(now);
  Object.assign(video, { seeking: false }); video.dispatchEvent(new Event('seeked'));
  expect(video.currentTime).toBe(10); expect(frames.size).toBe(0);
  runtime.preview(4); tick(22000); expect(video.currentTime).toBe(4);
  runtime.preview(null); tick(22016); expect(video.currentTime).toBe(10);
  scroll = 600; window.dispatchEvent(new Event('resize')); tick(22032); expect(video.currentTime).toBe(2);
  scroll = 2400; window.dispatchEvent(new Event('scroll')); tick(22048); expect(frames.size).toBe(1);
  runtime.enable(false); expect(frames.size).toBe(0); runtime.dispose();
});

it('mounts the background on late viewport binding, releases it when disabled and restores it on re-enable', () => {
  const { runtime, config } = setup(); runtime.enable(false);
  const start = document.querySelector('#start')!;
  const host = document.createElement('section'), canvas = document.createElement('canvas'); host.appendChild(canvas);
  const track = start.closest('[data-component-scroll-zone]')!; track.parentElement!.insertBefore(host, track);
  runtime.bind(canvas); runtime.enable(true); tick(); expect(canvas.closest('[data-scene-video-backdrop]')).not.toBeNull();
  expect(host.style.position).toBe('absolute');
  runtime.set({ ...config, enabled: false }); expect(canvas.parentElement).toBe(host);
  expect(host.style.position).toBe(''); expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
  runtime.set({ ...config, backdropClass: 'new-background' }); tick();
  expect(canvas.parentElement).toHaveClass('new-background');
  runtime.set(null); expect(canvas.parentElement).toBe(host); expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
  runtime.dispose();
});

it.each([undefined, 2, 3])('limits actual page scrolling to configured %sx and releases the cap for preview and disabling', maxScrollVideoRate => {
  const { runtime, video, config } = setup();
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  vi.spyOn(window, 'scrollTo').mockImplementation((options: ScrollToOptions | number) => { if (typeof options === 'object') scroll = options.top ?? scroll; });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10000 });
  runtime.set({ ...config, limitScrollToVideo: true, maxScrollVideoRate, smoothingMs: 1000 }); tick();
  const wheel = new WheelEvent('wheel', { deltaY: 3000, cancelable: true }); window.dispatchEvent(wheel);
  expect(wheel.defaultPrevented).toBe(true); tick(50);
  expect(scroll).toBeCloseTo(15 * (maxScrollVideoRate ?? 1)); expect(video.currentTime).toBeCloseTo(.05 * (maxScrollVideoRate ?? 1));
  runtime.preview(5); tick(100); expect(video.currentTime).toBe(5);
  const previewWheel = new WheelEvent('wheel', { deltaY: 3000, cancelable: true }); window.dispatchEvent(previewWheel); expect(previewWheel.defaultPrevented).toBe(false);
  runtime.preview(null); tick(150);
  runtime.set({ ...config, limitScrollToVideo: false }); tick(200);
  const released = new WheelEvent('wheel', { deltaY: 3000, cancelable: true }); window.dispatchEvent(released); expect(released.defaultPrevented).toBe(false);
  runtime.dispose(); delete (document.documentElement as any).scrollHeight;
});

it('synchronizes inner content with manual preview and restores neutral zones when the video is deleted', () => {
  const { runtime, video } = setup();
  const section = document.querySelector('#start')!;
  const viewport = section.parentElement as HTMLElement;
  expect(viewport).toHaveAttribute('data-scene-video-window');
  Object.defineProperties(viewport, { clientHeight: { value: 800 }, scrollHeight: { value: 1200 } });
  runtime.preview(5); tick(100); expect(viewport.scrollTop).toBe(400);
  runtime.preview(2); tick(200); expect(viewport.scrollTop).toBe(240);
  runtime.set(null);
  expect(document.querySelector('[data-scene-video-section]')).toBeNull();
  expect(section.parentElement).not.toHaveAttribute('data-scene-video-window');
  expect(section).toBeInTheDocument(); runtime.dispose();
});

it('keeps responding to page scroll after video end so terminal text reaches the footer', () => {
  const { runtime, video } = setup();
  const viewport = document.querySelector('#end')!.parentElement!;
  Object.defineProperties(viewport, { clientHeight: { value: 800 }, scrollHeight: { value: 2400 } });
  try {
    scroll = 3000; window.dispatchEvent(new Event('resize')); tick(100);
    expect(video.currentTime).toBe(10);
    expect(viewport.parentElement!.style.height).toBe('2400px');
    for (const [position, expected] of [[3800, 800], [4600, 1600], [5000, 1600], [3800, 800], [3000, 0]]) {
      scroll = position; window.dispatchEvent(new Event('scroll')); tick(position);
      expect(video.currentTime).toBe(10);
      expect(viewport.scrollTop).toBe(expected);
    }
  } finally { runtime.dispose(); }
});

it('keeps content on the latest scroll target during rapid seeks and delayed media events', () => {
  const { runtime, video } = setup();
  const viewport = document.querySelector('#start')!.parentElement!;
  Object.defineProperties(viewport, { clientHeight: { value: 800 }, scrollHeight: { value: 2000 } });
  try {
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(50);
    expect(viewport.scrollTop).toBe(1000);
    Object.assign(video, { seeking: true });
    scroll = 2700; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(runtime.status().target).toBe(9);
    expect(viewport.scrollTop).toBe(1200);
    scroll = 600; window.dispatchEvent(new Event('scroll')); tick(200);
    expect(runtime.status().target).toBe(2);
    expect(viewport.scrollTop).toBe(400);
    Object.assign(video, { seeking: false });
    video.currentTime = 9; video.dispatchEvent(new Event('seeked'));
    expect(viewport.scrollTop).toBe(400);
    expect(video.currentTime).toBe(2);
    video.dispatchEvent(new Event('loadeddata'));
    expect(viewport.scrollTop).toBe(400);
  } finally { runtime.dispose(); }
});

it('updates accumulation live without leaving pending scroll when it is switched off', () => {
  const { runtime, config } = setup();
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  vi.spyOn(window, 'scrollTo').mockImplementation((options: ScrollToOptions | number) => { if (typeof options === 'object') scroll = options.top ?? scroll; });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10000 });
  runtime.set({ ...config, limitScrollToVideo: true }); tick();
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 9000, cancelable: true })); tick(50);
  expect(scroll).toBe(15);
  runtime.set({ ...config, limitScrollToVideo: true, accumulateScroll: false }); tick(100);
  expect(scroll).toBe(15);
  vi.mocked(performance.now).mockReturnValue(100);
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 9000, cancelable: true })); tick(150);
  expect(scroll).toBe(30); tick(200); tick(250); expect(scroll).toBe(30);
  runtime.dispose(); delete (document.documentElement as any).scrollHeight;
});

it.each([.5, null])('applies per-segment limit %s instead of global and releases overrides with master switch', localRate => {
  const { runtime, video, config } = setup();
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  vi.spyOn(window, 'scrollTo').mockImplementation((options: ScrollToOptions | number) => { if (typeof options === 'object') scroll = options.top ?? scroll; });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10000 });
  const settings = { ...config, maxScrollVideoRate: 3, limitScrollToVideo: true, anchors: config.anchors.map((a, i) => i ? a : { ...a, maxScrollVideoRate: localRate }) };
  runtime.set(settings); tick();
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 1500, cancelable: true })); tick(50);
  expect(scroll).toBeCloseTo(localRate === null ? 1500 : 7.5);
  expect(video.currentTime).toBeCloseTo(localRate === null ? 5 : .025);
  runtime.set({ ...settings, limitScrollToVideo: false }); tick(100);
  const event = new WheelEvent('wheel', { deltaY: 1500, cancelable: true }); window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
  runtime.dispose(); delete (document.documentElement as any).scrollHeight;
});

it('stops a runtime seek at a reset anchor and resumes only with fresh scroll input', () => {
  const { runtime, video, config } = setup();
  runtime.enable(false);
  const holder = document.createElement('div'); holder.innerHTML = '<section id="middle"></section>';
  addComponentZoneFixtures(holder);
  document.getElementById('end')!.closest('[data-component-scroll-zone]')!.before(holder.firstElementChild!);
  vi.spyOn(document.getElementById('middle')!, 'getBoundingClientRect').mockImplementation(() => ({ top: 1500 - scroll } as DOMRect));
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  vi.spyOn(window, 'scrollTo').mockImplementation((options: ScrollToOptions | number) => { if (typeof options === 'object') scroll = options.top ?? scroll; });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 10000 });
  runtime.set({ ...config, limitScrollToVideo: true, anchors: [
    { ...config.anchors[0], maxScrollVideoRate: null },
    { id: 'middle', name: 'Middle', time: 5, selector: '#middle', hold: 0, maxScrollVideoRate: null, accumulateScroll: false, resetScrollOnEnter: true },
    config.anchors[1],
  ] }); runtime.enable(true); tick();
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 9000, cancelable: true })); tick(50);
  expect(scroll).toBe(1500); expect(video.currentTime).toBe(5);
  tick(500); expect(scroll).toBe(1500);
  vi.mocked(performance.now).mockReturnValue(500);
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 9000, cancelable: true })); tick(550);
  expect(scroll).toBe(3000); expect(video.currentTime).toBe(10);
  runtime.dispose(); delete (document.documentElement as any).scrollHeight;
});

it.each([false, true])('seeks video throughout the final content interval after deleting an end anchor, speed mode=%s', useScrollSpeed => {
  const { runtime, config, video } = setup();
  config.useScrollSpeed = useScrollSpeed;
  config.anchors[1].time = 6;
  const viewport = document.querySelector('#end')!.parentElement!;
  Object.defineProperty(viewport, 'scrollHeight', { value: 2400 });
  runtime.set(config); tick();
  try {
    for (const [position, time, text] of [[3000, 6, 0], [3600, 8, 800], [4200, 10, 1600], [3600, 8, 800]]) {
      scroll = position; window.dispatchEvent(new Event('scroll')); tick(position);
      expect(video.currentTime).toBe(time);
      expect(viewport.scrollTop).toBe(text);
    }
  } finally { runtime.dispose(); }
});

it('keeps scrolling text while video waits and restores physical progress after manual preview', () => {
  const { runtime, config, video } = setup();
  const first = document.querySelector('#start')!, second = document.querySelector('#end')!;
  Object.defineProperty(first.parentElement!, 'scrollHeight', { value: 3200 });
  Object.defineProperty(second.parentElement!, 'scrollHeight', { value: 1200 });
  vi.spyOn(second, 'getBoundingClientRect').mockImplementation(() => ({ top: parseFloat(first.parentElement!.parentElement!.style.height) - scroll } as DOMRect));
  runtime.set({ ...config, contentMode: 'switch', independentContentScroll: true, contentScrollSpeed: 1,
    anchors: [config.anchors[0], { ...config.anchors[1], time: 2 }] }); tick();
  try {
    for (const position of [600, 1200, 1800, 1200]) {
      scroll = position; window.dispatchEvent(new Event('scroll')); tick(position);
      expect(video.currentTime).toBe(2);
      expect(first.parentElement!.scrollTop).toBe(position);
      expect(first.parentElement!.dataset.sceneAnchorState).toBe('active');
      expect(second.parentElement!.dataset.sceneAnchorState).toBe('before');
    }
    runtime.preview(6); tick(2000);
    expect(video.currentTime).toBe(6);
    expect(second.parentElement!.scrollTop).toBe(400);
    runtime.preview(null); tick(2100);
    expect(video.currentTime).toBe(2);
    expect(first.parentElement!.scrollTop).toBe(1200);
    runtime.set({ ...config, contentMode: 'switch' }); tick(2200);
    expect(first.parentElement!.parentElement!.style.height).toBe('3000px');
  } finally { runtime.dispose(); }
});

it.each([false, true])('navigates to a bound anchor at its own speed with frozen video=%s', freezeVideo => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(6000);
  vi.spyOn(window, 'scrollTo').mockImplementation(options => { scroll = (options as ScrollToOptions).top ?? 0; });
  const { runtime, config, video, scene } = setup();
  document.body.insertAdjacentHTML('beforeend', '<button id="goto"><span>Next</span></button>');
  Object.defineProperties(video, { videoWidth: { value: 2 }, videoHeight: { value: 2 } });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  const content = document.querySelector('#start')!.parentElement!;
  Object.defineProperty(content, 'scrollHeight', { value: 2000 });
  config.anchors[1].navigation = { selector: '#goto', speed: 1000, freezeVideo };
  runtime.set({ ...config, limitScrollToVideo: true, contentMode: 'switch', smoothingMs: 300 }); tick();
  try {
    const click = new MouseEvent('click', { bubbles: true, cancelable: true }); document.querySelector('#goto span')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    const plane = scene.children.find(child => (child as THREE.Mesh).material instanceof THREE.MeshBasicMaterial && !!((child as THREE.Mesh).material as THREE.MeshBasicMaterial).map) as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    if (freezeVideo) expect(plane.material.map).toBeInstanceOf(THREE.CanvasTexture);
    for (let now = 50; now <= 1000; now += 50) tick(now);
    expect(scroll).toBe(1000);
    expect(video.currentTime).toBeCloseTo(freezeVideo ? 0 : 10 / 3);
    expect(content.scrollTop).toBeCloseTo(400); // Content moves even while the image is frozen.
    for (let now = 1050; now <= 3100; now += 50) tick(now);
    expect(scroll).toBe(3000); expect(video.currentTime).toBe(10);
    expect(plane.material.map).toBeInstanceOf(THREE.VideoTexture);
    runtime.dispose();
    const after = new MouseEvent('click', { bubbles: true, cancelable: true }); document.querySelector('#goto')!.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  } finally { runtime.dispose(); }
});

it.each([
  { shared: undefined, override: undefined, expected: 60 },
  { shared: 600, override: undefined, expected: 30 },
  { shared: 600, override: 1200, expected: 60 },
])('uses shared navigation speed with optional per-anchor override (shared=$shared, override=$override)', ({ shared, override, expected }) => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(6000);
  vi.spyOn(window, 'scrollTo').mockImplementation(options => { scroll = (options as ScrollToOptions).top ?? 0; });
  const { runtime, config } = setup();
  document.body.insertAdjacentHTML('beforeend', '<button id="goto">Next</button>');
  config.anchors[1].navigation = { selector: '#goto', freezeVideo: true, ...(override === undefined ? {} : { speed: override }) };
  runtime.set({ ...config, navigationSpeed: shared }); tick();
  try {
    document.querySelector('#goto')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    tick(50); expect(scroll).toBe(expected);
  } finally { runtime.dispose(); }
});

it('opens shared hashes and updates the URL during instant navigation', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(6000);
  vi.spyOn(window, 'scrollTo').mockImplementation(options => { scroll = (options as ScrollToOptions).top ?? 0; });
  window.history.replaceState(null, '', '#end');
  const { runtime, config } = setup();
  try {
    expect(scroll).toBe(3000);
    document.body.insertAdjacentHTML('beforeend', '<button id="goto">Start</button>');
    config.anchors[0].navigation = { selector: '#goto', freezeVideo: false };
    runtime.set({ ...config, navigationSpeed: 'instant' }); tick(20);
    document.querySelector('#goto')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    tick(50); expect(scroll).toBe(0); expect(window.location.hash).toBe('#start');
    window.history.replaceState(null, '', '#end'); window.dispatchEvent(new Event('hashchange'));
    tick(100); expect(scroll).toBe(3000);
    window.history.replaceState(null, '', '#start'); window.dispatchEvent(new Event('popstate'));
    tick(150); expect(scroll).toBe(0);
  } finally {
    runtime.dispose();
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
});

it('cancels anchor navigation on user wheel input and keeps the current page position', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(6000);
  vi.spyOn(window, 'scrollTo').mockImplementation(options => { scroll = (options as ScrollToOptions).top ?? 0; });
  const { runtime, config, video } = setup();
  document.body.insertAdjacentHTML('beforeend', '<button id="goto">Next</button>');
  config.anchors[1].navigation = { selector: '#goto', speed: 1000, freezeVideo: true };
  runtime.set(config); tick();
  try {
    document.querySelector('#goto')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    tick(50); expect(scroll).toBe(50);
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 })); tick(100); tick(150);
    expect(scroll).toBe(50); expect(video.currentTime).toBeCloseTo(50 / 300);
  } finally { runtime.dispose(); }
});

it('retargets navigation in reverse and retains the frozen image until the destination seek decodes', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  let now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(6000);
  vi.spyOn(window, 'scrollTo').mockImplementation(options => { scroll = (options as ScrollToOptions).top ?? 0; });
  const { runtime, config, video, scene } = setup();
  document.body.insertAdjacentHTML('beforeend', '<button id="next">Next</button><button id="back">Back</button>');
  Object.defineProperties(video, { videoWidth: { value: 2 }, videoHeight: { value: 2 } });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  config.anchors[0].navigation = { selector: '#back', speed: 2000, freezeVideo: true };
  config.anchors[1].navigation = { selector: '#next', speed: 1000, freezeVideo: true };
  runtime.set(config); tick();
  const plane = scene.children.find(child => (child as THREE.Mesh).material instanceof THREE.MeshBasicMaterial && !!((child as THREE.Mesh).material as THREE.MeshBasicMaterial).map) as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  const click = (id: string) => document.querySelector(id)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  try {
    video.currentTime = 1; Object.assign(video, { seeking: true });
    click('#next'); const held = plane.material.map!, dispose = vi.spyOn(held, 'dispose');
    for (now = 50; now <= 500; now += 50) tick(now);
    expect(scroll).toBe(500); expect(video.currentTime).toBe(1);
    now = 500; click('#back');
    for (now = 550; now <= 800; now += 50) tick(now);
    expect(scroll).toBe(0); expect(plane.material.map).toBe(held); expect(dispose).not.toHaveBeenCalled();
    // Complete an obsolete in-flight seek; the image stays until the new one finishes.
    let current = 1;
    Object.defineProperty(video, 'currentTime', { configurable: true, get: () => current, set: value => { current = value; Object.assign(video, { seeking: true }); } });
    Object.assign(video, { seeking: false }); video.dispatchEvent(new Event('seeked'));
    expect(current).toBe(0); expect(plane.material.map).toBe(held);
    Object.assign(video, { seeking: false }); video.dispatchEvent(new Event('seeked'));
    expect(plane.material.map).toBeInstanceOf(THREE.VideoTexture); expect(dispose).toHaveBeenCalledOnce();
    click('#next'); const secondHeld = plane.material.map!, disposeSecond = vi.spyOn(secondHeld, 'dispose');
    runtime.enable(false); expect(disposeSecond).toHaveBeenCalledOnce(); expect(frames.size).toBe(0);
  } finally { runtime.dispose(); }
});

it('replaces a video with a shorter source, releases inactive sections and restores them with a longer source', () => {
  const { runtime, config } = setup();
  config.anchors[1].navigation = { selector: '#inactive-go', speed: 1000, freezeVideo: false };
  document.body.insertAdjacentHTML('beforeend', '<button id="inactive-go">Go</button>');
  const lastWindow = document.querySelector('#end')!.parentElement!;
  try {
    runtime.set({ ...config, src: '/short.mp4', duration: 4, end: 4 }); tick();
    const shortVideo = videos.at(-1)!;
    expect(runtime.get()!.anchors).toEqual(config.anchors);
    expect(lastWindow.hasAttribute('data-scene-video-window')).toBe(false);
    expect(runtime.status().error).toBe('');
    scroll = 600; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(shortVideo.currentTime).toBe(2);
    scroll = 3000; window.dispatchEvent(new Event('scroll')); tick(200);
    expect(shortVideo.currentTime).toBe(4);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.querySelector('#inactive-go')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    scroll = 300; window.dispatchEvent(new Event('scroll')); tick(300);
    expect(shortVideo.currentTime).toBe(1);
    runtime.set({ ...config, src: '/long.mp4', duration: 15, end: 15 }); tick(400);
    expect(lastWindow.hasAttribute('data-scene-video-window')).toBe(true);
    expect(runtime.status().error).toBe('');
    expect(runtime.get()!.anchors).toEqual(config.anchors);
  } finally { runtime.dispose(); }
});

it('reloads a replaced source when the URL is unchanged but its duration changes', () => {
  const { runtime, config } = setup();
  try {
    runtime.set({ ...config, duration: 4, end: 4 }); tick();
    expect(videos).toHaveLength(2);
    expect(videos[0].hasAttribute('src')).toBe(false);
    expect(runtime.get()!.anchors).toEqual(config.anchors);
  } finally { runtime.dispose(); }
});

it('requires valid layout for navigation but preserves page initialization during selector edits', () => {
  const { runtime, config, video } = setup();
  try {
    expect(runtime.status()).toMatchObject({ ready: true, pageReady: true });
    runtime.enable(false); expect(runtime.status()).toMatchObject({ ready: false, pageReady: false });
    runtime.enable(true); tick(); expect(runtime.status()).toMatchObject({ ready: true, pageReady: true });
    runtime.set({ ...config, anchors: [{ ...config.anchors[0], selector: '#missing' }, config.anchors[1]] });
    tick(); expect(runtime.status()).toMatchObject({ ready: false, pageReady: true });
    runtime.set(config); tick(); expect(runtime.status()).toMatchObject({ ready: true, pageReady: true });
    video.dispatchEvent(new Event('error')); expect(runtime.status()).toMatchObject({ ready: false, pageReady: false });
  } finally { runtime.dispose(); }
  expect(runtime.status()).toMatchObject({ ready: false, pageReady: false });
});

it('does not enable navigation on metadata alone; readiness follows first decoded frame and replacement', () => {
  const { runtime, video, config } = setup(1);
  try {
    Object.defineProperty(video, 'readyState', { value: 1 });
    video.dispatchEvent(new Event('loadedmetadata')); tick();
    expect(runtime.status().ready).toBe(false);
    Object.defineProperty(video, 'readyState', { value: 2 });
    video.dispatchEvent(new Event('loadeddata'));
    expect(runtime.status().ready).toBe(true);
    runtime.set({ ...config, src: '/replacement.mp4' });
    expect(runtime.status().ready).toBe(false);
    Object.defineProperty(videos.at(-1)!, 'readyState', { value: 0 }); tick();
    expect(runtime.status().ready).toBe(false);
  } finally { runtime.dispose(); }
});

it('activates scene playback on the current video slide and releases it in reverse', () => {
  const { runtime, config } = setup();
  runtime.set({ ...config, anchors: config.anchors.map(anchor => ({ ...anchor, autoplay: true })) }); tick();
  try {
    expect(document.querySelector('#start')).toHaveAttribute('data-scene-autoplay-active', 'true');
    scroll = 3000; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(document.querySelector('#start')).not.toHaveAttribute('data-scene-autoplay-active');
    expect(document.querySelector('#end')).toHaveAttribute('data-scene-autoplay-active', 'true');
    scroll = 1500; window.dispatchEvent(new Event('scroll')); tick(150);
    expect(document.querySelector('#end')).not.toHaveAttribute('data-scene-autoplay-active');
    expect(document.querySelector('#start')).toHaveAttribute('data-scene-autoplay-active', 'true');
    runtime.enable(false);
    expect(document.querySelector('#start')).not.toHaveAttribute('data-scene-autoplay-active');
  } finally { runtime.dispose(); }
});

it('loops explicitly requested scene playback and stops it when control returns to scroll', async () => {
  const { runtime, video } = setup();
  const play = vi.spyOn(video, 'play').mockResolvedValue(undefined), pause = vi.spyOn(video, 'pause');
  try {
    await runtime.play(true, true);
    expect(play).toHaveBeenCalledOnce(); expect(video.loop).toBe(true); expect(runtime.status().preview).toBe(false);
    video.currentTime = 10; tick(100);
    expect(video.currentTime).toBe(0); expect(runtime.status().playing).toBe(true); expect(runtime.status().preview).toBe(false);
    runtime.preview(null);
    expect(pause).toHaveBeenCalled(); expect(video.loop).toBe(false); expect(runtime.status().playing).toBe(false);
  } finally { runtime.dispose(); }
});

it('keeps page readiness stable during slow seeks and routine layout refreshes', () => {
  const { runtime, video } = setup();
  const reported: boolean[] = [];
  const unsubscribe = runtime.subscribe(() => reported.push(runtime.status().ready));
  try {
    for (const position of [10, 20, 30, 20, 10]) {
      Object.defineProperty(video, 'readyState', { value: 1 });
      video.seeking = true;
      scroll = position; window.dispatchEvent(new Event('scroll')); tick(position * 100);
      expect(runtime.status().ready).toBe(true);
      Object.defineProperty(video, 'readyState', { value: 2 }); video.seeking = false;
      video.currentTime = runtime.status().target; video.dispatchEvent(new Event('seeked'));
      window.dispatchEvent(new Event('resize'));
      // A decoder notification may arrive before the scheduled layout refresh.
      video.dispatchEvent(new Event('seeked')); tick(position * 100 + 16);
    }
    expect(reported.length).toBeGreaterThan(0);
    expect(reported.every(Boolean)).toBe(true);
    video.dispatchEvent(new Event('error'));
    expect(reported.at(-1)).toBe(false);
  } finally { unsubscribe(); runtime.dispose(); }
});

it('uses the reverse clip decoder and reports a shared timeline without seeking the forward video every frame', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  const callbacks = new Map<HTMLVideoElement, VideoFrameRequestCallback>();
  vi.stubGlobal('requestVideoFrameCallback', undefined);
  const originalFrameCallback = HTMLVideoElement.prototype.requestVideoFrameCallback;
  const originalCancel = HTMLVideoElement.prototype.cancelVideoFrameCallback;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (fn) { callbacks.set(this, fn); return 1; };
  HTMLVideoElement.prototype.cancelVideoFrameCallback = vi.fn();
  const { runtime, config, video } = setup();
  try {
    Object.defineProperties(video, { videoWidth: { value: 640 }, videoHeight: { value: 360 } });
    scroll = 1500;
    runtime.set({ ...config, catchUp: true, reverseCatchUp: true, smoothingMs: 0, contentSmoothingMs: 0,
      reverseVideo: { enabled: true, src: '/reverse.mp4', duration: 10 } });
    video.currentTime = 6; tick();
    const reverse = videos[1];
    Object.defineProperties(reverse, { videoWidth: { value: 640 }, videoHeight: { value: 360 } });
    expect(reverse.src).toContain('/reverse.mp4');
    scroll = 1000; window.dispatchEvent(new Event('scroll')); tick(100);
    expect(reverse.currentTime).toBe(4);
    reverse.dispatchEvent(new Event('seeked'));
    callbacks.get(reverse)?.(100, { mediaTime: 4 } as VideoFrameCallbackMetadata);
    await Promise.resolve();
    reverse.currentTime = 4.5;
    callbacks.get(reverse)?.(150, { mediaTime: 4.5 } as VideoFrameCallbackMetadata);
    expect(runtime.status().time).toBeCloseTo(5.5);
    expect(video.currentTime).toBe(6);
    expect(runtime.status().playing).toBe(true);
    await runtime.play(); tick(175);
    expect(runtime.status().playing).toBe(true);
    expect(video.currentTime).toBeCloseTo(5.5);
    expect(reverse.getAttribute('src')).toBeNull();
    runtime.preview(3); tick(200);
    expect(runtime.status().preview).toBe(true);
    expect(video.currentTime).toBe(3);
    expect(reverse.getAttribute('src')).toBeNull();
  } finally {
    runtime.dispose();
    if (originalFrameCallback) HTMLVideoElement.prototype.requestVideoFrameCallback = originalFrameCallback;
    else Reflect.deleteProperty(HTMLVideoElement.prototype, 'requestVideoFrameCallback');
    if (originalCancel) HTMLVideoElement.prototype.cancelVideoFrameCallback = originalCancel;
    else Reflect.deleteProperty(HTMLVideoElement.prototype, 'cancelVideoFrameCallback');
  }
});

it('gates scroll readiness on full downloads and holds the first frame after both files load', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  let blobId = 0;
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => `blob:video-${++blobId}`), revokeObjectURL: vi.fn() });
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => ({ ok: true, blob: async () => new Blob(['video']) })));
  const { runtime, config } = setup();
  try {
    runtime.set({ ...config, waitForVideoLoad: true, catchUp: true, reverseCatchUp: true,
      reverseVideo: { enabled: true, src: '/reverse.mp4', duration: 10 } }); tick();
    const forward = videos.at(-2)!, reverse = videos.at(-1)!;
    for (const media of [forward, reverse]) Object.defineProperties(media, { videoWidth: { value: 640 }, videoHeight: { value: 360 } });
    expect(runtime.status().ready).toBe(false);
    expect(runtime.status().error).toBe('');
    expect(document.documentElement.style.overflow).toBe('hidden');
    await vi.waitFor(() => expect(reverse.src).toContain('blob:video-'));
    expect(fetch).toHaveBeenCalledTimes(2);
    forward.dispatchEvent(new Event('loadeddata')); tick(100);
    expect(runtime.status().ready).toBe(false);
    reverse.dispatchEvent(new Event('loadeddata'));
    await vi.waitFor(() => expect(document.querySelector('[role=status]')).toBeNull());
    tick(200);
    expect(runtime.status().ready).toBe(true);
    expect(document.documentElement.style.overflow).not.toBe('hidden');
    expect(forward.src).toContain('blob:video-');
    expect(reverse.src).toContain('blob:video-');
    tick(300); tick(400);
    expect(runtime.status().time).toBe(0);
    expect(reverse.currentTime).toBe(0);
    expect(play).not.toHaveBeenCalled();
  } finally { runtime.dispose(); }
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
});
