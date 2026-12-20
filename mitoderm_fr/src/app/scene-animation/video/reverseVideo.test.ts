import { afterEach, expect, it, vi } from 'vitest';
import { createReverseVideoPlayer } from './reverseVideo';
import { createVideo, parseVideo, replaceVideoSource } from './model';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it('persists the optional reverse source, validates duration and drops it when replacing the original', () => {
  const config = createVideo('/forward.mp4', 'Video', 10);
  const reverseVideo = { enabled: true, src: '/reverse.mp4', duration: 10 };
  expect(parseVideo({ ...config, reverseVideo }).reverseVideo).toEqual(reverseVideo);
  expect(() => parseVideo({ ...config, reverseVideo: { ...reverseVideo, duration: 8 } })).toThrow(/длительность/);
  expect(replaceVideoSource({ ...config, reverseVideo }, '/new.mp4', 10).reverseVideo).toBeUndefined();
});
function setup() {
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const draw = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: draw } as unknown as CanvasRenderingContext2D);
  const forward = document.createElement('video'), reverse = document.createElement('video');
  const callbacks = new Map<HTMLVideoElement, VideoFrameRequestCallback>();
  for (const media of [forward, reverse]) {
    Object.defineProperties(media, { readyState: { value: 2 }, seeking: { value: false, writable: true }, videoWidth: { value: 640 }, videoHeight: { value: 360 }, duration: { value: 10 } });
    media.requestVideoFrameCallback = vi.fn(fn => { callbacks.set(media, fn); return 1; });
    media.cancelVideoFrameCallback = vi.fn();
  }
  forward.currentTime = 6;
  const changed = vi.fn(), player = createReverseVideoPlayer(forward, reverse, 10, 1 / 30, changed);
  const frame = (media: HTMLVideoElement, time: number) => callbacks.get(media)?.(0, { mediaTime: time } as VideoFrameCallbackMetadata);
  return { forward, reverse, player, frame, draw, changed };
}
it('holds the visible image until the matching reversed frame is decoded, then plays natively', async () => {
  const { player, forward, reverse, frame, draw } = setup();
  try {
    player.drive(-1, 1, 0, 10);
    expect(reverse.currentTime).toBe(4);
    const count = draw.mock.calls.length;
    frame(reverse, 1);
    expect(draw).toHaveBeenCalledTimes(count);
    reverse.dispatchEvent(new Event('seeked')); frame(reverse, 4);
    await Promise.resolve();
    expect(player.direction).toBe(-1);
    expect(reverse.play).toHaveBeenCalled();
    reverse.currentTime = 4.5; frame(reverse, 4.5);
    expect(player.time).toBeCloseTo(5.5);
    expect(forward.currentTime).toBe(6);
    player.drive(1, 1, 0, 10);
    expect(forward.currentTime).toBeCloseTo(5.5);
    forward.dispatchEvent(new Event('seeked')); frame(forward, 5.5);
    expect(player.direction).toBe(1);
  } finally { player.dispose(); }
});
it('ignores stale prepared frames after direction changes and callbacks after disposal', () => {
  const { player, reverse, frame, draw } = setup();
  player.drive(-1, 1, 0, 10);
  player.drive(1, 1, 0, 10);
  const count = draw.mock.calls.length;
  reverse.dispatchEvent(new Event('seeked')); frame(reverse, 4);
  expect(player.direction).toBe(1);
  expect(draw).toHaveBeenCalledTimes(count);
  player.dispose(); frame(reverse, 4);
  expect(draw).toHaveBeenCalledTimes(count);
});

it('stops at media end and reports the logical endpoint', () => {
  const { player, reverse, frame } = setup();
  try {
    player.drive(-1, 1, 0, 10);
    reverse.dispatchEvent(new Event('seeked')); frame(reverse, 4);
    reverse.dispatchEvent(new Event('ended'));
    expect(player.time).toBe(0);
    expect(player.moving).toBe(false);
  } finally { player.dispose(); }
});
it('prepares the inactive decoder only once during braking', () => {
  const { player, reverse } = setup();
  try {
    const set = vi.spyOn(reverse, 'currentTime', 'set');
    player.prepare(-1); player.prepare(-1); player.prepare(-1);
    expect(set).toHaveBeenCalledTimes(1);
  } finally { player.dispose(); }
});
it('surfaces decoder errors and stops both tracks', () => {
  const { player, reverse } = setup();
  try {
    player.drive(-1, 1, 0, 10); reverse.dispatchEvent(new Event('error'));
    expect(player.error).toContain('недоступно');
    expect(player.moving).toBe(false);
  } finally { player.dispose(); }
});

it('restarts forward at zero when its frame arrives before seeked', () => {
  const { player, forward, reverse, frame } = setup();
  try {
    player.drive(-1, 1, 0, 10);
    reverse.dispatchEvent(new Event('seeked')); frame(reverse, 4);
    reverse.dispatchEvent(new Event('ended'));
    expect(player.time).toBe(0);
    player.drive(1, 1, 0, 10);
    Object.assign(forward, { seeking: true }); frame(forward, 0);
    expect(player.direction).toBe(-1);
    Object.assign(forward, { seeking: false }); forward.dispatchEvent(new Event('seeked'));
    expect(player.direction).toBe(1);
    expect(player.moving).toBe(true);
  } finally { player.dispose(); }
});
it('reuses a confirmed first frame after idle cancels a pending switch', () => {
  const { player, forward, reverse, frame } = setup();
  try {
    player.drive(-1, 1, 0, 10); reverse.dispatchEvent(new Event('seeked')); frame(reverse, 4);
    reverse.dispatchEvent(new Event('ended'));
    player.drive(1, 1, 0, 10);
    player.drive(0, 1, 0, 10); frame(forward, 0);
    player.drive(1, 1, 0, 10);
    // Seeking within the same decoded frame need not emit another frame callback.
    forward.dispatchEvent(new Event('seeked'));
    expect(player.direction).toBe(1);
    expect(player.moving).toBe(true);
  } finally { player.dispose(); }
});

it('finishes an anchor seek while scroll input becomes idle', () => {
  const { player, forward, reverse, frame } = setup();
  try {
    player.drive(-1, 1, 0, 10); frame(reverse, 4);
    player.seek(5);
    player.drive(0, 1, 0, 10);
    reverse.currentTime = 5; frame(reverse, 5);
    expect(player.time).toBe(5);
    player.drive(1, 1, 0, 10);
    expect(forward.currentTime).toBe(5);
  } finally { player.dispose(); }
});
it('finishes a pending decoder handoff during a scroll pause without losing direction', () => {
  const { player, reverse, frame } = setup();
  try {
    player.drive(-1, 1, 0, 10);
    player.drive(0, 1, 0, 10);
    frame(reverse, 4);
    expect(player.direction).toBe(-1);
    expect(player.moving).toBe(false);
    player.drive(-1, 1, 0, 10);
    expect(player.moving).toBe(true);
  } finally { player.dispose(); }
});

it('holds the first frame at the top without starting the reverse file at its end', () => {
  const { player, forward, reverse, frame } = setup();
  try {
    forward.currentTime = 0; frame(forward, 0);
    vi.mocked(reverse.play).mockClear();
    const seek = vi.spyOn(reverse, 'currentTime', 'set');
    player.drive(-1, 1, 0, 10);
    expect(seek).not.toHaveBeenCalled();
    expect(player.time).toBe(0);
    expect(reverse.play).not.toHaveBeenCalled();
    player.drive(1, 1, 0, 10);
    expect(player.moving).toBe(true);
    expect(player.direction).toBe(1);
  } finally { player.dispose(); }
});
it('does not restart an ended reverse video when its last frame callback arrives late', () => {
  const { player, reverse, frame } = setup();
  try {
    player.drive(-1, 1, 0, 10); frame(reverse, 4);
    reverse.currentTime = 10;
    reverse.dispatchEvent(new Event('ended'));
    vi.mocked(reverse.play).mockClear();
    frame(reverse, 10 - 1 / 30);
    player.drive(-1, 1, 0, 10);
    expect(player.time).toBe(0);
    expect(player.moving).toBe(false);
    expect(reverse.play).not.toHaveBeenCalled();
  } finally { player.dispose(); }
});
it('settles a seek to the beginning even when the reverse last frame PTS precedes duration', () => {
  const { player, reverse, frame } = setup();
  try {
    player.drive(-1, 1, 0, 10); frame(reverse, 4);
    player.seek(0);
    vi.mocked(reverse.play).mockClear();
    frame(reverse, 10 - 1 / 30);
    expect(player.time).toBe(0);
    expect(player.moving).toBe(false);
    expect(reverse.play).not.toHaveBeenCalled();
  } finally { player.dispose(); }
});
