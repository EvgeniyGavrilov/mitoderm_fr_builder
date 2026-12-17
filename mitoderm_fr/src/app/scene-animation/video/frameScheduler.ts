import type { RenderFpsMode } from './model';
import { createAdaptiveFrameRate } from './adaptiveFrameRate';

export interface FrameSchedulerSettings { mode: RenderFpsMode; sourceFps?: number; customFps?: number }
interface FrameVideo {
  currentTime?: number;
  requestVideoFrameCallback?: (callback: (now: number, metadata: { mediaTime: number }) => void) => number;
  cancelVideoFrameCallback?: (id: number) => void;
}
export function createFrameScheduler(video: FrameVideo, getSettings: () => FrameSchedulerSettings, update: (now: number) => void) {
  let disposed = false, scheduled = false, handle = 0, generation = 0, lastUpdate: number | undefined, lastMediaTime: number | undefined, mode: RenderFpsMode | undefined, source = 30;
  let adaptive = createAdaptiveFrameRate(source), history: number[] = [];
  const cancel = () => {
    generation++;
    if (!scheduled) return;
    if (typeof video.cancelVideoFrameCallback === 'function') video.cancelVideoFrameCallback(handle);
    else cancelAnimationFrame(handle);
    scheduled = false; handle = 0;
  };
  const resetTiming = () => { lastUpdate = undefined; lastMediaTime = undefined; history = []; adaptive.reset(); };
  function configure() {
    const settings = getSettings(), nextSource = settings.sourceFps && settings.sourceFps > 0 ? settings.sourceFps : 30;
    if (source !== nextSource) { source = nextSource; adaptive = createAdaptiveFrameRate(source); resetTiming(); }
    if (mode !== settings.mode) { mode = settings.mode; resetTiming(); }
  }
  function limit() { configure(); return mode === 'custom' ? getSettings().customFps ?? source : mode === 'adaptive' ? adaptive.current : source; }
  function schedule() {
    if (disposed || scheduled) return;
    configure(); scheduled = true;
    const request = ++generation;
    const deliver = (now: number) => { if (!disposed && request === generation) onFrame(now); };
    if (typeof video.requestVideoFrameCallback === 'function') handle = video.requestVideoFrameCallback(deliver);
    else handle = requestAnimationFrame(deliver);
  }
  function onFrame(now: number) {
    scheduled = false; handle = 0;
    if (disposed) return;
    configure();
    const mediaTime = video.currentTime, wrapped = lastMediaTime !== undefined && mediaTime !== undefined && mediaTime < lastMediaTime - .001;
    lastMediaTime = mediaTime;
    const fps = limit(), nativeCallback = typeof video.requestVideoFrameCallback === 'function', interval = 1000 / fps;
    if (!wrapped && (mode !== 'video' || !nativeCallback) && lastUpdate !== undefined && now - lastUpdate < interval - .5) { schedule(); return; }
    const expected = lastUpdate === undefined ? now : lastUpdate + interval;
    lastUpdate = now; history.push(now); history = history.filter(time => now - time <= 1000);
    if (mode === 'adaptive') adaptive.sample(Math.max(0, (now - expected) / interval), now);
    update(now);
  }
  return {
    schedule,
    currentLimit: limit,
    actualFps(now: number) {
      const times = history.filter(time => now - time <= 1000);
      return times.length < 2 ? 0 : (times.length - 1) * 1000 / (times.at(-1)! - times[0]);
    },
    reset() { cancel(); resetTiming(); },
    stop() { cancel(); resetTiming(); },
    dispose() { disposed = true; cancel(); history = []; },
  };
}
