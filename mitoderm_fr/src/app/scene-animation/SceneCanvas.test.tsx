import { ComponentScrollZones } from '@app/component-layout/ComponentLayout';
import { mockVideoFrameRects } from '@test/mockVideoFrameRects';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SceneCanvas } from './SceneCanvas';
import { initialTimeline, newTrack, zoomSpin } from './v2/model';
const { renderers, metadataProbe, editorApis } = vi.hoisted(() => ({ renderers: [] as any[], metadataProbe: vi.fn(), editorApis: [] as any[] }));
vi.mock('./video/media', async importOriginal => ({ ...await importOriginal<typeof import('./video/media')>(), measureVideoFrameRate: metadataProbe }));
vi.mock('three', async importOriginal => {
  const actual = await importOriginal<typeof import('three')>();
  return { ...actual, WebGLRenderer: class {
    domElement = document.createElement('canvas');
    options: unknown;
    setPixelRatio = vi.fn(); setSize = vi.fn(); render = vi.fn(); dispose = vi.fn();
    constructor(options: unknown) { this.options = options; renderers.push(this); }
  } };
});
vi.mock('./SceneEditor', () => ({ SceneEditor: (props: { api: unknown }) => { editorApis.push(props.api); return null; } }));
vi.mock('./viewportGizmo', () => ({ createViewportGizmo: () => ({ select() {}, sync() {}, setVisible() {}, dispose() {} }) }));
const source = { componentId: 'Example', version: 'v1', sourceFile: 'scene.json' };
const frames = new Map<number, FrameRequestCallback>();
let observer: IntersectionObserverCallback, observedHost: Element, disconnect: ReturnType<typeof vi.fn>, nextFrame = 0;
beforeEach(() => {
  mockVideoFrameRects();
  frames.clear(); renderers.length = 0; editorApis.length = 0;
  metadataProbe.mockReset(); metadataProbe.mockReturnValue(new Promise(() => {}));
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++nextFrame, callback); return nextFrame; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  disconnect = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: IntersectionObserverCallback) { observer = callback; }
    observe(host: Element) { observedHost = host; } disconnect = disconnect;
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });
function tick(now = 0) { act(() => { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(now)); }); }
function visibility(isIntersecting: boolean) { act(() => observer([{ target: observedHost, isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver)); }
it('uses lightweight WebGL for a video scene on a narrow high-DPR viewport', async () => {
  vi.stubGlobal('devicePixelRatio', 3); vi.stubGlobal('innerWidth', 390);
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const { createVideo } = await import('./video/model');
  const view = render(<SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [], video: createVideo('/video.mp4', 'Video', 10) }} />);
  const renderer = renderers[0];
  expect(renderer.options).toMatchObject({ antialias: false });
  expect(renderer.setPixelRatio).toHaveBeenCalledWith(1.5);
  view.unmount();
});

it('uses a native HTML video instead of drawing WebGL when disabled', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const { createVideo } = await import('./video/model');
  const video = { ...createVideo('/video.mp4', 'Video', 10), useWebGL: false };
  const view = render(<SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [], video }} />);
  const renderer = renderers[0]; renderer.render.mockClear(); tick();
  expect(renderer.render).not.toHaveBeenCalled();
  expect(renderer.domElement.style.opacity).toBe('0');
  expect(view.container.querySelector('[data-scene-canvas] video')).not.toBeNull();
  view.unmount();
});

it('enriches legacy video FPS metadata without reloading the media', async () => {
  metadataProbe.mockResolvedValue({ sourceFps: 24, sourceFrameRateType: 'constant' });
  const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const { createVideo } = await import('./video/model');
  const view = render(<SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [], video: createVideo('/video.mp4', 'Video', 10) }} />);
  await act(async () => { await Promise.resolve(); });
  expect(metadataProbe).toHaveBeenCalledOnce();
  expect(editorApis.at(-1).video()).toMatchObject({ sourceFps: 24, sourceFrameRateType: 'constant' });
  expect(load).toHaveBeenCalledOnce();
  view.unmount();
});

it('aborts obsolete metadata even if the editor later returns to the same video URL', async () => {
  let finish!: (value: { sourceFps: number }) => void;
  metadataProbe.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const { createVideo } = await import('./video/model');
  const initial = createVideo('/video.mp4', 'Video', 10);
  const view = render(<SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [], video: initial }} />);
  const api = editorApis.at(-1), signal = metadataProbe.mock.calls[0][1];
  act(() => api.setVideo({ ...initial, src: '/new.mp4' }));
  expect(signal.aborted).toBe(true);
  act(() => api.setVideo(initial));
  await act(async () => finish({ sourceFps: 99 }));
  expect(api.video().sourceFps).toBeUndefined();
  view.unmount();
});

it('decouples CSS canvas size from GPU allocation and debounces viewport reallocations', async () => {
  vi.useFakeTimers();
  const { VIDEO_VIEWPORT_EVENT } = await import('./video/backdrop');
  const view = render(<SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [] }} />);
  const renderer = renderers[0], host = view.container.querySelector('[data-scene-canvas]')!;
  renderer.setSize.mockClear();
  Object.defineProperties(host, { clientWidth: { value: 390 }, clientHeight: { value: 700 } });
  renderer.domElement.dispatchEvent(new Event(VIDEO_VIEWPORT_EVENT));
  expect(renderer.setSize).not.toHaveBeenCalled();
  expect(renderer.domElement.style.width).toBe('100%');
  expect(renderer.domElement.style.height).toBe('100%');
  act(() => { vi.advanceTimersByTime(120); });
  expect(renderer.setSize).toHaveBeenCalledWith(390, 700, false);
  view.unmount();
});

it('does not redraw static canvases for rapid page scrolling and releases scheduled work on unmount', () => {
  const view = render(<SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [] }} />);
  tick(); const renderer = renderers[0]; renderer.render.mockClear();
  for (let i = 0; i < 100; i++) fireEvent.scroll(window);
  tick(); expect(renderer.render).not.toHaveBeenCalled(); expect(frames.size).toBe(0);
  visibility(false); tick(); expect(renderer.render).not.toHaveBeenCalled();
  visibility(true); tick(); expect(renderer.render).toHaveBeenCalledOnce();
  fireEvent.resize(window); view.unmount(); expect(frames.size).toBe(0);
  expect(disconnect).toHaveBeenCalledOnce(); expect(renderer.dispose).toHaveBeenCalledOnce();
});
it('coalesces scroll bursts, skips invisible WebGL work and resumes at current scroll progress', () => {
  const timeline = initialTimeline();
  timeline.anchors = ['start', 'end'].map(id => ({ id, name: id, selector: `#${id}`, edge: 'start' as const, viewport: 0 }));
  timeline.tracks = [{ ...newTrack('camera'), steps: { start: { ...zoomSpin, spin: undefined, frames: [{ at: 0, values: { x: 0 } }, { at: 1, values: { x: 10 } }] } } }];
  render(<><section id="start" /><section id="end" /><SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [], timeline }} /></>);
  let scroll = 0;
  vi.spyOn(document.querySelector('#start')!, 'getBoundingClientRect').mockImplementation(() => ({ top: -scroll, height: 100 } as DOMRect));
  vi.spyOn(document.querySelector('#end')!, 'getBoundingClientRect').mockImplementation(() => ({ top: 1000 - scroll, height: 100 } as DOMRect));
  tick(); const renderer = renderers[0]; renderer.render.mockClear();
  for (let i = 0; i < 100; i++) fireEvent.scroll(window);
  expect(frames.size).toBe(1); tick(); expect(renderer.render).toHaveBeenCalledOnce();
  visibility(false); tick(); renderer.render.mockClear(); scroll = 1000;
  fireEvent.scroll(window); tick(); expect(renderer.render).not.toHaveBeenCalled();
  visibility(true); tick(); expect(renderer.render).toHaveBeenCalledOnce();
  expect(renderer.render.mock.calls[0][1].position.x).toBeCloseTo(10);
});

it('renders and resizes the video backdrop even when its original component slot is offscreen', async () => {
  vi.useFakeTimers();
  const { createVideo } = await import('./video/model');
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const video = createVideo('/video.mp4', 'Video', 10);
  video.anchors[0].selector = '#a'; video.anchors[1].selector = '#b';
  const view = render(<main><section id="source"><SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [], video }} /></section><ComponentScrollZones><section id="a" /></ComponentScrollZones><ComponentScrollZones><section id="b" /></ComponentScrollZones></main>);
  vi.spyOn(view.container.querySelector('main')!, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 1000, top: 0, bottom: 4000 } as DOMRect);
  vi.spyOn(view.container.querySelector('#a')!, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 3000 } as DOMRect);
  vi.spyOn(view.container.querySelector('#b')!, 'getBoundingClientRect').mockReturnValue({ top: 3000, bottom: 4000 } as DOMRect);
  visibility(false); tick(); tick(); act(() => { vi.runAllTimers(); });
  const renderer = renderers[0];
  expect(renderer.domElement.closest('[data-scene-video-backdrop]')).not.toBeNull();
  expect(renderer.setSize).toHaveBeenCalledWith(1000, window.innerHeight, false);
  expect(renderer.render).toHaveBeenCalled();
  view.unmount(); expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
  expect(frames.size).toBe(0);
});

it('does not clear the drawing buffer when viewport dimensions are unchanged', async () => {
  const { VIDEO_VIEWPORT_EVENT } = await import('./video/backdrop');
  const view = render(<SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [] }} />);
  const renderer = renderers[0]; renderer.setSize.mockClear();
  renderer.domElement.dispatchEvent(new Event(VIDEO_VIEWPORT_EVENT));
  expect(renderer.setSize).not.toHaveBeenCalled();
  view.unmount();
});

it.each([false, true])('starts video for an active parent slide with optional repeat=%s and stops on exit', async loop => {
  const { createVideo } = await import('./video/model');
  const { setSceneSlidePlayback } = await import('./slidePlayback');
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const video = createVideo('/video.mp4', 'Video', 10);
  if (loop) video.loop = true;
  const view = render(<section id="slide" data-scene-autoplay-active="true"><SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [], video }} /></section>);
  const slide = document.querySelector('#slide')!;
  expect(document.querySelector('[data-scene-canvas]')).toBeInTheDocument();
  expect(play).toHaveBeenCalledOnce();
  expect(play.mock.contexts[0].loop).toBe(loop);
  act(() => setSceneSlidePlayback(slide, false));
  expect(pause).toHaveBeenCalled();
  act(() => setSceneSlidePlayback(slide, true));
  expect(play).toHaveBeenCalledTimes(2);
  expect(play.mock.contexts[1].loop).toBe(loop);
  view.unmount();
  const calls = pause.mock.calls.length;
  act(() => setSceneSlidePlayback(slide, false));
  expect(pause).toHaveBeenCalledTimes(calls);
});

it('keeps the nested player layout paused when an inline parent scrolls away and releases it with its owner', async () => {
  const { createVideo } = await import('./video/model');
  const { setSceneSlidePlayback, SCENE_PLAYBACK_EVENT } = await import('./slidePlayback');
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const video = createVideo('/video.mp4', 'Video', 10); video.loop = true; video.contentMode = 'switch';
  video.anchors[0].selector = '#a'; video.anchors[1] = { ...video.anchors[1], selector: '#b', time: 5 };
  const view = render(<main><section id="slide" data-scene-player-owned="true"><SceneCanvas source={source} revision={{ id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [], video }} /></section><ComponentScrollZones><section id="a" /></ComponentScrollZones><ComponentScrollZones><section id="b" /></ComponentScrollZones></main>);
  const slide = document.querySelector('#slide')!, first = document.getElementById('a')!;
  vi.spyOn(view.container.querySelector('main')!, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 1000, top: 0, bottom: 4000 } as DOMRect);
  vi.spyOn(first, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 3000 } as DOMRect);
  vi.spyOn(document.getElementById('b')!, 'getBoundingClientRect').mockReturnValue({ top: 3000, bottom: 4000 } as DOMRect);
  const renderer = renderers[0];
  tick(); expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
  expect(first.parentElement!.parentElement!.style.display).toBe('contents');
  visibility(false); tick(); renderer.render.mockClear();
  act(() => setSceneSlidePlayback(slide, true)); await act(async () => {}); tick(); tick();
  expect(renderer.render).toHaveBeenCalled();
  expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
  expect(first.parentElement!.parentElement!.style.display).toBe('contents');
  act(() => window.dispatchEvent(new CustomEvent(SCENE_PLAYBACK_EVENT, { detail: { target: slide, playing: false, preserveLayout: true } }))); tick();
  expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
  expect(first.parentElement!.parentElement!.style.display).toBe('contents');
  act(() => setSceneSlidePlayback(slide, false)); tick();
  expect(document.querySelector('[data-scene-video-backdrop]')).not.toBeNull();
  expect(first.parentElement!.parentElement!.style.display).toBe('flow-root');
  view.unmount();
});

it('restores neutral zones around surviving content when React deletes the video component', async () => {
  const { createVideo } = await import('./video/model');
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const video = createVideo('/video.mp4', 'Video', 10); video.anchors[0].selector = '#a'; video.anchors[1].selector = '#b';
  const revision = { id: 's', name: 'Scene', htmlVersion: 'v1', htmlFingerprint: '', objects: [], video };
  function View({ show }: { show: boolean }) { return <main>{show && <section><SceneCanvas source={source} revision={revision} /></section>}<ComponentScrollZones><section id="a"><input defaultValue="Keep this" /></section></ComponentScrollZones><ComponentScrollZones><section id="b" /></ComponentScrollZones></main>; }
  const view = render(<View show />), first = document.getElementById('a')!;
  vi.spyOn(first, 'getBoundingClientRect').mockReturnValue({ top: 0 } as DOMRect);
  vi.spyOn(document.getElementById('b')!, 'getBoundingClientRect').mockReturnValue({ top: 3000 } as DOMRect);
  tick(); expect(document.querySelectorAll('[data-scene-video-section]')).toHaveLength(2);
  view.rerender(<View show={false} />);
  expect(document.querySelector('[data-scene-video-section]')).toBeNull();
  expect(document.querySelector('[data-scene-video-backdrop]')).toBeNull();
  expect(document.getElementById('a')).toBe(first); expect(first.querySelector('input')!.value).toBe('Keep this');
});
