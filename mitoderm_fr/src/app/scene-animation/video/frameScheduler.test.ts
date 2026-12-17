import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createFrameScheduler, type FrameSchedulerSettings } from './frameScheduler';

let callbacks: Map<number, { callback: (now: number, metadata: { mediaTime: number }) => void }>, nextId = 0;
beforeEach(() => { callbacks = new Map(); nextId = 0; });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function video() {
  return {
    currentTime: 0,
    requestVideoFrameCallback: vi.fn((callback: (now: number, metadata: { mediaTime: number }) => void) => { callbacks.set(++nextId, { callback }); return nextId; }),
    cancelVideoFrameCallback: vi.fn((id: number) => { callbacks.delete(id); }),
  };
}
function fire(now: number) {
  const pending = [...callbacks.values()]; callbacks.clear();
  for (const { callback } of pending) callback(now, { mediaTime: now / 1000 });
}
function setup(settings: FrameSchedulerSettings) {
  const media = video(), update = vi.fn(() => scheduler.schedule());
  const scheduler = createFrameScheduler(media, () => settings, update);
  return { media, scheduler, update };
}

it('renders every real frame in video mode', () => {
  const { scheduler, update } = setup({ mode: 'video', sourceFps: 24 });
  scheduler.schedule(); fire(0); fire(41); fire(83);
  expect(update).toHaveBeenCalledTimes(3);
  expect(scheduler.actualFps(83)).toBeCloseTo(24.096, 2);
  scheduler.dispose();
});

it.each(['stop', 'reset', 'dispose'] as const)('ignores an already queued callback after %s', action => {
  const { scheduler, update } = setup({ mode: 'video', sourceFps: 24 });
  scheduler.schedule();
  const stale = [...callbacks.values()][0].callback;
  scheduler[action]();
  if (action !== 'dispose') scheduler.schedule();
  stale(50, { mediaTime: .05 });
  expect(update).not.toHaveBeenCalled();
  if (action !== 'dispose') {
    expect(callbacks.size).toBe(1);
    fire(100); expect(update).toHaveBeenCalledOnce();
  }
  scheduler.dispose(); expect(callbacks.size).toBe(0);
});

it('caps custom FPS without duplicating frames above the source rate', () => {
  const settings: FrameSchedulerSettings = { mode: 'custom', sourceFps: 24, customFps: 12 };
  const { scheduler, update } = setup(settings);
  scheduler.schedule(); fire(0); fire(41); fire(84);
  expect(update).toHaveBeenCalledTimes(2);
  settings.customFps = 60; scheduler.reset(); scheduler.schedule(); fire(125); fire(166);
  expect(update).toHaveBeenCalledTimes(4);
  scheduler.dispose();
});

it('renders a loop wrap immediately instead of waiting for the custom FPS interval', () => {
  const { media, scheduler, update } = setup({ mode: 'custom', sourceFps: 24, customFps: 12 });
  media.currentTime = 5; scheduler.schedule(); fire(0);
  media.currentTime = .2; fire(16);
  expect(update).toHaveBeenCalledTimes(2);
  scheduler.dispose();
});

it('resets timing on mode changes and cancels pending work on dispose', () => {
  const settings: FrameSchedulerSettings = { mode: 'custom', sourceFps: 24, customFps: 12 };
  const { scheduler, media, update } = setup(settings);
  scheduler.schedule(); fire(0);
  settings.mode = 'video'; fire(41);
  expect(update).toHaveBeenCalledTimes(2);
  scheduler.dispose();
  expect(media.cancelVideoFrameCallback).toHaveBeenCalled();
  expect(callbacks.size).toBe(0);
});
