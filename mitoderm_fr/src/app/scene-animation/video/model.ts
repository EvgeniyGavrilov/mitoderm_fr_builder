export const VIDEO_ID = 'scene-video';
export const DEFAULT_CONTENT_SMOOTHING_MS = 160;
export const DEFAULT_NAVIGATION_SPEED = 1200;
export type NavigationSpeed = number | 'instant';
export interface AnchorNavigation { selector: string; speed?: NavigationSpeed; freezeVideo: boolean }
export interface VideoAnchor { id: string; name: string; time: number; selector: string; hold: number; zIndex?: number; maxScrollVideoRate?: number | null; accumulateScroll?: boolean; resetScrollOnEnter?: boolean; autoplay?: boolean; navigation?: AnchorNavigation }
export type RenderFpsMode = 'video' | 'custom' | 'adaptive';
export type SourceFrameRateType = 'constant' | 'variable' | 'unknown';
export type VideoFrameMetadata = Pick<SceneVideo, 'sourceFps' | 'sourceFrameRateType'>;
export interface SceneVideo {
  autoplay?: boolean;
  loop?: boolean;
  useWebGL?: boolean;
  catchUp?: boolean;
  catchUpRate?: number;
  resetOnAnchor?: boolean;
  reverseCatchUp?: boolean;
  waitForVideoLoad?: boolean;
  reverseVideo?: { enabled: boolean; src: string; duration: number };
  sourceFps?: number;
  sourceFrameRateType?: SourceFrameRateType;
  renderFpsMode?: RenderFpsMode;
  customFps?: number;
  contentMode?: 'continuous' | 'switch';
  independentContentScroll?: boolean; contentScrollSpeed?: number;
  limitContentWhileVideoWaits?: boolean;
  version: 1; name: string; src: string; duration: number; start: number; end: number;
  enabled: boolean; fit: 'cover' | 'contain'; pixelsPerSecond: number; useScrollSpeed: boolean;
  wrapper: string; scrollContainer?: string; smoothingMs?: number; contentSmoothingMs?: number; backdropClass?: string; limitScrollToVideo?: boolean; maxScrollVideoRate?: number; accumulateScroll?: boolean; scrollTailFactor?: number; stickyExit?: boolean; backdropExtendToTop?: boolean; navigationSpeed?: NavigationSpeed; anchors: VideoAnchor[];
}
export function createVideo(src: string, name: string, duration: number, metadata: VideoFrameMetadata = {}): SceneVideo {
  return { version: 1, name, src, duration, start: 0, end: duration, enabled: true, fit: 'cover', pixelsPerSecond: 300, useScrollSpeed: false, wrapper: '', scrollContainer: '', smoothingMs: 0, contentSmoothingMs: DEFAULT_CONTENT_SMOOTHING_MS, contentMode: 'continuous', ...metadata,
    anchors: [{ id: 'video-start', name: 'Начало', time: 0, selector: '', hold: 0 }, { id: 'video-end', name: 'Конец', time: duration, selector: '', hold: 0 }] };
}
const finite = (n: unknown, min: number, max: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const text = (s: unknown, max: number): s is string => typeof s === 'string' && s.length <= max;
export function parseVideo(input: unknown): SceneVideo {
  const v = input as SceneVideo;
  if (!v || v.version !== 1 || !text(v.name, 120) || !v.name.trim() || !text(v.src, 2048) || !/^(https?:\/\/|\/(?!\/)|\.\/media\/[a-zA-Z0-9-]+\.(mp4|webm)$)/.test(v.src)
    || !finite(v.duration, .001, 86400) || !finite(v.start, 0, v.duration) || !finite(v.end, v.start + .001, v.duration)
    || !['cover', 'contain'].includes(v.fit) || typeof v.enabled !== 'boolean' || typeof v.useScrollSpeed !== 'boolean'
    || (v.autoplay !== undefined && typeof v.autoplay !== 'boolean')
    || (v.loop !== undefined && typeof v.loop !== 'boolean')
    || (v.useWebGL !== undefined && typeof v.useWebGL !== 'boolean')
    || (v.catchUp !== undefined && typeof v.catchUp !== 'boolean')
    || (v.catchUpRate !== undefined && !finite(v.catchUpRate, .1, 10))
    || (v.resetOnAnchor !== undefined && typeof v.resetOnAnchor !== 'boolean')
    || (v.waitForVideoLoad !== undefined && typeof v.waitForVideoLoad !== 'boolean')
    || (v.reverseCatchUp !== undefined && typeof v.reverseCatchUp !== 'boolean')
    || (v.sourceFps !== undefined && !finite(v.sourceFps, .1, 240))
    || (v.sourceFrameRateType !== undefined && !['constant', 'variable', 'unknown'].includes(v.sourceFrameRateType))
    || (v.renderFpsMode !== undefined && !['video', 'custom', 'adaptive'].includes(v.renderFpsMode))
    || (v.customFps !== undefined && !finite(v.customFps, 1, 240))
    || (v.renderFpsMode === 'custom' && v.customFps === undefined)
    || (v.limitScrollToVideo !== undefined && typeof v.limitScrollToVideo !== 'boolean')
    || (v.maxScrollVideoRate !== undefined && !finite(v.maxScrollVideoRate, .1, 100))
    || (v.accumulateScroll !== undefined && typeof v.accumulateScroll !== 'boolean')
    || (v.scrollTailFactor !== undefined && !finite(v.scrollTailFactor, 0, 1))
    || (v.stickyExit !== undefined && typeof v.stickyExit !== 'boolean')
    || (v.backdropExtendToTop !== undefined && typeof v.backdropExtendToTop !== 'boolean')
    || (v.backdropClass !== undefined && (!text(v.backdropClass, 300) || !/^[a-zA-Z0-9_\-\s]*$/.test(v.backdropClass)))
    || (v.smoothingMs !== undefined && !finite(v.smoothingMs, 0, 2000))
    || (v.contentSmoothingMs !== undefined && !finite(v.contentSmoothingMs, 0, 2000))
    || (v.contentMode !== undefined && !['continuous', 'switch'].includes(v.contentMode))
    || (v.independentContentScroll !== undefined && typeof v.independentContentScroll !== 'boolean')
    || (v.limitContentWhileVideoWaits !== undefined && typeof v.limitContentWhileVideoWaits !== 'boolean')
    || (v.contentScrollSpeed !== undefined && !finite(v.contentScrollSpeed, .1, 10))
    || (v.scrollContainer !== undefined && !text(v.scrollContainer, 300))
    || (v.navigationSpeed !== undefined && v.navigationSpeed !== 'instant' && !finite(v.navigationSpeed, 100, 20000))
    || !finite(v.pixelsPerSecond, 1, 10000) || !text(v.wrapper, 300) || !Array.isArray(v.anchors) || v.anchors.length < 2 || v.anchors.length > 100) throw new Error('Некорректные настройки видео.');
  const ids = new Set<string>(), selectors = new Set<string>();
  if (v.reverseVideo !== undefined) {
    const reverse = v.reverseVideo;
    if (!reverse || typeof reverse.enabled !== 'boolean' || !text(reverse.src, 2048)
      || !/^(https?:\/\/|\/(?!\/)|\.\/media\/[a-zA-Z0-9-]+\.(mp4|webm)$)/.test(reverse.src)
      || !finite(reverse.duration, .001, 86400) || Math.abs(reverse.duration - v.duration) > .05)
      throw new Error('Реверс-видео должно иметь ту же длительность, что и основное видео (допуск 0.05 с).');
  }
  v.anchors.forEach((a, i) => {
    if (a?.navigation !== undefined && (!a.navigation || !text(a.navigation.selector, 300) || (a.navigation.speed !== undefined && a.navigation.speed !== 'instant' && !finite(a.navigation.speed, 100, 20000)) || typeof a.navigation.freezeVideo !== 'boolean')) throw new Error('Некорректные настройки перехода к якорю. Скорость: 100–20000 px/с или instant.');
    if (!a || !text(a.id, 100) || !a.id || ids.has(a.id) || !text(a.name, 120) || !a.name.trim() || !text(a.selector, 300)
      || (a.maxScrollVideoRate !== undefined && a.maxScrollVideoRate !== null && !finite(a.maxScrollVideoRate, .1, 100))
      || (a.accumulateScroll !== undefined && typeof a.accumulateScroll !== 'boolean')
      || (a.resetScrollOnEnter !== undefined && typeof a.resetScrollOnEnter !== 'boolean')
      || (a.autoplay !== undefined && typeof a.autoplay !== 'boolean')
      || (a.zIndex !== undefined && (!finite(a.zIndex, -1000, 1000) || !Number.isInteger(a.zIndex)))
      || (a.selector && selectors.has(a.selector)) || !finite(a.hold, 0, 100000) || !finite(a.time, v.start, 86400)
      || (i > 0 && a.time <= v.anchors[i - 1].time)) throw new Error('Таймкоды должны возрастать, секции и ID не должны повторяться.');
    ids.add(a.id); if (a.selector) selectors.add(a.selector);
  });
  // An anchor at the source end can retain settings from a previously longer
  // source; it has no outgoing video segment until that range becomes available.
  return structuredClone(v);
}
/** Replace media, not the authored route. Full-source ranges follow the new
 * duration; explicit trims are retained where the new source contains them. */
export function replaceVideoSource(video: SceneVideo, src: string, duration: number, metadata: VideoFrameMetadata = {}): SceneVideo {
  const end = video.end === video.duration ? duration : Math.min(video.end, duration);
  const settings = { ...video, reverseVideo: undefined, sourceFps: undefined, sourceFrameRateType: undefined };
  return parseVideo({ ...settings, ...metadata, src, duration, end, start: video.start < end ? video.start : 0 });
}
/** Runtime projection only: never persist this filtered list back to scene.json. */
export function playableVideo(video: SceneVideo): SceneVideo {
  const anchors = video.anchors.filter(anchor => anchor.time <= video.end);
  return { ...video, anchors, start: anchors[0]?.time ?? video.start };
}
export function removeVideoAnchor(video: SceneVideo, id: string): SceneVideo {
  if (!video.anchors.some(anchor => anchor.id === id)) throw new Error('Точка не найдена.');
  if (video.anchors.length <= 2) throw new Error('Для пути нужны минимум две точки: начало и конец.');
  const anchors = video.anchors.filter(anchor => anchor.id !== id).map(anchor => ({ ...anchor }));
  // Deleting a section must never trim the source range. The first remaining
  // section takes over the beginning; the last plays through the independent end.
  if (id === video.anchors[0].id) anchors[0].time = video.start;
  return parseVideo({ ...video, anchors });
}
export function videoSegments(video: SceneVideo) {
  let offset = 0;
  return video.anchors.filter(anchor => anchor.time < video.end).map((anchor, i) => {
    const next = video.anchors[i + 1];
    const end = next && next.time <= video.end ? next : { time: video.end, name: 'Конец видео' };
    const distance = (end.time - anchor.time) * video.pixelsPerSecond + anchor.hold;
    const segment = { anchor, end, offset, distance }; offset += distance; return segment;
  });
}
export function timeAtDistance(video: SceneVideo, distance: number): number {
  if (distance <= 0) return Math.min(video.end, video.anchors[0]?.time ?? video.start);
  for (const s of videoSegments(video)) if (distance < s.offset + s.distance) {
    return s.anchor.time + Math.max(0, distance - s.offset - s.anchor.hold) / video.pixelsPerSecond;
  }
  return video.end;
}
/** Measured scroll velocity integrates over dt; re-anchoring prevents drift and handles holds. */
export function advanceFromScroll(video: SceneVideo, before: number, after: number, milliseconds: number) {
  const previous = timeAtDistance(video, before), target = timeAtDistance(video, after);
  const rate = milliseconds > 0 ? (target - previous) / (milliseconds / 1000) : 0;
  return { time: milliseconds > 0 ? Math.max(video.start, Math.min(video.end, previous + rate * milliseconds / 1000)) : target, rate };
}
