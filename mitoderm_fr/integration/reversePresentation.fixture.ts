import { createReversePresentation } from '../src/app/scene-animation/video/reversePresentation';
import { Scene } from 'three';
import { createVideoRuntime } from '../src/app/scene-animation/video/runtime';
import { createVideo } from '../src/app/scene-animation/video/model';

declare const VIDEO_SOURCE: string;
const video = document.createElement('video');
video.muted = true; video.playsInline = true; video.preload = 'auto';
video.style.cssText = 'position:absolute;inset:0;width:320px;height:180px';
document.body.append(video);
const assert = (ok: unknown, message: string) => { if (!ok) throw new Error(message); };
const event = (type: string) => new Promise<void>(resolve => video.addEventListener(type, () => resolve(), { once: true }));
async function seek(time: number) {
  const decoded = event('seeked');
  const presented = new Promise<number>(resolve => {
    const frame: VideoFrameRequestCallback = (_now, metadata) => {
      if (metadata.mediaTime <= time + .001 && metadata.mediaTime >= time - 1 / 24 - .001) resolve(metadata.mediaTime);
      else video.requestVideoFrameCallback(frame);
    };
    video.requestVideoFrameCallback(frame);
  });
  video.currentTime = time; await decoded;
  return presented;
}
async function run() {
  const loaded = event('loadeddata'); video.src = VIDEO_SOURCE; await loaded;
  await seek(8);
  let accepted = 0;
  const surface = createReversePresentation(video, () => 1 / 24, () => { accepted++; })!;
  assert(surface, 'Could not create reverse surface');
  surface.image.style.width = '320px'; surface.image.style.height = '180px';
  video.after(surface.image);
  const snapshot = () => surface.image.toDataURL();
  const initial = snapshot();
  try {
    surface.request(7.95);
    // Real pixels move forward while currentTime reports the pending reverse
    // request, reproducing a compositor frame arriving after a newer seek.
    const futureFrame = seek(9);
    Object.defineProperty(video, 'currentTime', { configurable: true, get: () => 7.95 });
    await futureFrame; surface.decoded();
    assert(!surface.ready, 'Future compositor frame completed a reverse request');
    assert(snapshot() === initial, 'Future pixels replaced the held reverse image');
    delete (video as Partial<HTMLVideoElement>).currentTime;
    await seek(7.95); surface.decoded();
    assert(surface.ready && accepted === 1, 'Requested reverse frame was not accepted');
    assert(snapshot() !== initial, 'Accepted reverse pixels were not copied');
    const last = snapshot();
    surface.request(7.9);
    const staleFrame = seek(8.5);
    Object.defineProperty(video, 'currentTime', { configurable: true, get: () => 7.9 });
    await staleFrame; surface.decoded();
    assert(snapshot() === last && !surface.ready, 'A late forward frame flashed after reverse playback began');
    delete (video as Partial<HTMLVideoElement>).currentTime;
    await seek(7.9); surface.decoded();
    assert(surface.ready && accepted === 2, 'Second reverse frame was not accepted');
    const dimensions = [video.videoWidth, video.videoHeight], duration = video.duration;
    surface.dispose(); video.remove();
    return { ok: true, accepted, dimensions, runtime: await runtimeCheck(duration) };
  } finally { surface.dispose(); video.remove(); }
}
async function runtimeCheck(duration: number) {
  document.body.innerHTML = '<div><div id="host"><canvas></canvas></div><mito-scroll-zone data-component-scroll-zone><mito-content-zone data-component-content-zone><section id="start">Start</section></mito-content-zone></mito-scroll-zone><mito-scroll-zone data-component-scroll-zone><mito-content-zone data-component-content-zone><section id="end">End</section></mito-content-zone></mito-scroll-zone></div>';
  document.querySelectorAll<HTMLElement>('mito-scroll-zone,mito-content-zone').forEach(node => { node.style.display = 'contents'; });
  const runtime = createVideoRuntime(new Scene(), () => {});
  runtime.bind(document.querySelector('canvas')!);
  const config = { ...createVideo(new URL(VIDEO_SOURCE).pathname, 'Test', duration), useWebGL: false, catchUp: true, reverseCatchUp: true, catchUpRate: 2, sourceFps: 24, contentSmoothingMs: 0 };
  config.anchors[0].selector = '#start'; config.anchors[1].selector = '#end';
  runtime.set(config);
  const media = document.querySelector('video')!;
  const raf = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  let lastMediaTime = 0, frameRequest = 0;
  const observe: VideoFrameRequestCallback = (_now, metadata) => { lastMediaTime = metadata.mediaTime; frameRequest = media.requestVideoFrameCallback(observe); };
  const copied: number[] = [], draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (...args: Parameters<typeof draw>) {
    if (this.canvas.dataset.sceneVideoBackdrop === 'reverse') copied.push(lastMediaTime);
    return draw.apply(this, args);
  };
  try {
    await new Promise<void>(resolve => media.addEventListener('loadeddata', () => resolve(), { once: true }));
    frameRequest = media.requestVideoFrameCallback(observe);
    const ready = new Promise<void>(resolve => media.addEventListener('seeked', () => resolve(), { once: true }));
    runtime.preview(20); await ready; await raf(); await raf();
    scrollTo(0, 4800); runtime.preview(null); await raf(); await raf();
    const start = performance.now();
    while (performance.now() - start < 2000) {
      scrollTo(0, 4800 - (performance.now() - start) * .4); await raf();
    }
    assert(runtime.status().error === '', runtime.status().error);
    assert(copied.length > 5, `Reverse playback stalled: ${JSON.stringify({ copied, status: runtime.status() })}`);
    assert(copied.every((time, i) => !i || time <= copied[i - 1] + .001), `Reverse image moved forward: ${copied}`);
    assert(document.querySelector('video')!.nextElementSibling?.matches('canvas[data-scene-video-backdrop="reverse"]'), 'Native video is not covered by the accepted frame');
    return { frames: copied.length, first: copied[0], last: copied.at(-1) };
  } finally {
    media.cancelVideoFrameCallback(frameRequest); runtime.dispose(); CanvasRenderingContext2D.prototype.drawImage = draw;
  }
}
(window as unknown as { result: Promise<unknown> }).result = run().catch(error => ({ error: String(error) }));
