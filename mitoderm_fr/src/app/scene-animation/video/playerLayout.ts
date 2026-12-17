import { resolvePageTarget } from '../anchors/targets';
import { contentFlowAtOffset, contentOffset } from './contentFlow';
import { createSectionFrame } from './sectionFrame';
import { smoothContentOffset } from './smoothing';
import { switchContentAtOffset, switchContentTarget } from './switchContent';
import type { SceneVideo } from './model';
import { createSceneWidthResizeObserver } from '../observerPolicy';

/** Time-driven content clipped to an inline player; no page-scroll ownership. */
export function controlVideoPlayerLayout(video: SceneVideo, resized: () => void, canvas: HTMLCanvasElement) {
  const anchors = video.anchors.filter(anchor => anchor.selector && anchor.time <= video.end);
  const blocks = anchors.map(anchor => {
    const block = resolvePageTarget(anchor.selector);
    if (!(block instanceof HTMLElement)) throw new Error('Якорь видео должен указывать HTML-компонент.');
    if (block.contains(canvas)) throw new Error('Выберите компоненты отдельно от самого плеера.');
    return block;
  });
  if (new Set(blocks).size !== blocks.length || blocks.some((block, i) => blocks.some((other, j) => i !== j && block.contains(other)))) {
    throw new Error('Выберите отдельные компоненты для якорей видео.');
  }
  const frames: ReturnType<typeof createSectionFrame>[] = [];
  try { blocks.forEach(block => frames.push(createSectionFrame(block, resized))); }
  catch (error) { frames.forEach(frame => frame.dispose()); throw error; }
  let currentTime = video.start, offset: number | undefined, active: number | undefined, autoplaySlide: HTMLElement | undefined;
  function syncContent(time = currentTime, elapsedMs = 0, responseMs = 0) {
    currentTime = time;
    if (!frames.length) return false;
    const rect = canvas.getBoundingClientRect(), height = rect.height;
    frames.forEach((frame, index) => frame.resizePlayer(rect, anchors[index].zIndex ?? 1));
    const heights = frames.map(frame => frame.viewport.scrollHeight), times = anchors.map(anchor => anchor.time);
    let currentAnchor = 0;
    while (currentAnchor + 1 < times.length && time >= times[currentAnchor + 1]) currentAnchor++;
    const playerVisible = rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0;
    autoplaySlide = playerVisible && anchors[currentAnchor]?.autoplay ? blocks[currentAnchor] : undefined;
    const switched = video.contentMode === 'switch' ? switchContentTarget(heights, times, time, height, 0, video.end) : undefined;
    const destination = switched?.offset ?? contentOffset(heights, times, time, height, 0, video.end);
    offset = offset === undefined || switched && active !== switched.active ? destination : smoothContentOffset(offset, destination, elapsedMs, responseMs);
    active = switched?.active;
    const flow = switched ? switchContentAtOffset(heights, switched.active, offset, height) : contentFlowAtOffset(heights, offset, height);
    frames.forEach((frame, i) => {
      const end = times[i + 1] ?? video.end;
      const progress = end > times[i] ? (time - times[i]) / (end - times[i]) : time >= times[i] ? 1 : 0;
      frame.publishProgress(progress, time < times[i] ? 'before' : progress >= 1 ? 'after' : 'active', video.contentMode ?? 'continuous');
      frame.place(flow[i].scroll, time < times[0] ? height : flow[i].top, rect.top, height, height, rect.left, rect.width);
      if (frame.viewport.style.visibility === 'hidden') frame.viewport.inert = true;
    });
    return offset !== destination;
  }
  const observer = createSceneWidthResizeObserver(resized);
  observer?.observe(canvas); blocks.forEach(block => observer?.observe(block));
  return {
    blocks, syncContent,
    autoplaySlide: () => autoplaySlide,
    get valid() { return canvas.isConnected && frames.every(frame => frame.valid); },
    refresh() { syncContent(); return ''; },
    dispose() { observer?.disconnect(); frames.forEach(frame => frame.dispose()); },
  };
}
