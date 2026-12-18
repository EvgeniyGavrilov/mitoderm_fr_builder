import { afterEach, expect, it, vi } from 'vitest';
import { createReversePresentation } from './reversePresentation';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function setup(native = true) {
  const video = document.createElement('video'), drawImage = vi.fn(), presented = vi.fn();
  Object.defineProperties(video, { readyState: { value: 2 }, videoWidth: { value: 640 }, videoHeight: { value: 360 }, seeking: { writable: true, value: false } });
  video.currentTime = 8;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  const frames = new Map<number, VideoFrameRequestCallback>();
  let id = 0;
  if (native) {
    video.requestVideoFrameCallback = vi.fn(fn => { frames.set(++id, fn); return id; });
    video.cancelVideoFrameCallback = vi.fn(id => { frames.delete(id); });
  }
  const surface = createReversePresentation(video, () => 1 / 24, presented)!;
  function frame(mediaTime: number) {
    const callbacks = [...frames.values()]; frames.clear();
    callbacks.forEach(fn => fn(0, { mediaTime } as VideoFrameCallbackMetadata));
  }
  function seek(time: number) { surface.request(time); video.currentTime = time; }
  return { video, drawImage, presented, frames, surface, frame, seek };
}

it.each([true, false])('requires both the requested frame and seeked, frame first=%s', frameFirst => {
  const { surface, frame, seek, presented } = setup();
  try {
    seek(7.95);
    if (frameFirst) frame(7.916667); else surface.decoded();
    expect(surface.ready).toBe(false); expect(presented).not.toHaveBeenCalled();
    if (frameFirst) surface.decoded(); else frame(7.916667);
    expect(surface.ready).toBe(true); expect(presented).toHaveBeenCalledOnce();
  } finally { surface.dispose(); }
});

it('keeps the accepted image when currentTime is correct but the compositor shows a future frame', () => {
  const { surface, frame, seek, drawImage, presented } = setup();
  try {
    seek(7.95); surface.decoded();
    frame(8.1); frame(8); // Requested time already says 7.95 in both callbacks.
    expect(drawImage).toHaveBeenCalledOnce(); // Only the initial held image.
    expect(surface.ready).toBe(false); expect(presented).not.toHaveBeenCalled();
    frame(7.916667);
    expect(drawImage).toHaveBeenCalledTimes(2);
    seek(7.9); surface.decoded();
    frame(7.916667); frame(9); // Late previous frame and late forward frame.
    expect(drawImage).toHaveBeenCalledTimes(2); expect(surface.ready).toBe(false);
    frame(7.875);
    expect(drawImage).toHaveBeenCalledTimes(3); expect(surface.ready).toBe(true);
  } finally { surface.dispose(); }
});

it('does not release the next seek for an unrelated seeked event', () => {
  const { surface, video, frame, seek } = setup();
  try {
    seek(7.95); frame(7.916667); video.currentTime = 8.5; surface.decoded();
    expect(surface.ready).toBe(false);
    video.currentTime = 7.95; surface.decoded(); expect(surface.ready).toBe(true);
  } finally { surface.dispose(); }
});

it('handles a seek within the accepted frame without waiting for a duplicate video callback', () => {
  const { surface, frame, seek } = setup();
  try {
    seek(7.95); surface.decoded(); frame(7.916667);
    seek(7.94); surface.decoded(); expect(surface.ready).toBe(true);
  } finally { surface.dispose(); }
});

it('cancels callbacks and ignores queued frames after disposal', () => {
  const { surface, frames, seek, drawImage, presented } = setup();
  seek(7.95); surface.decoded();
  const stale = [...frames.values()][0];
  surface.dispose(); stale(0, { mediaTime: 7.916667 } as VideoFrameCallbackMetadata);
  expect(frames.size).toBe(0); expect(drawImage).toHaveBeenCalledOnce(); expect(presented).not.toHaveBeenCalled();
});

it('keeps a paint boundary after seeked when frame callbacks are unavailable', () => {
  const callbacks = new Map<number, FrameRequestCallback>(); let id = 0;
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { callbacks.set(++id, fn); return id; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => callbacks.delete(id));
  const tick = () => { const pending = [...callbacks.values()]; callbacks.clear(); pending.forEach(fn => fn(0)); };
  const { surface, seek, drawImage } = setup(false);
  try {
    seek(7.95); surface.decoded(); tick();
    expect(surface.ready).toBe(false); expect(drawImage).toHaveBeenCalledOnce();
    tick(); expect(surface.ready).toBe(true); expect(drawImage).toHaveBeenCalledTimes(2);
  } finally { surface.dispose(); }
});
