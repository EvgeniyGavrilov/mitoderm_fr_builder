import { leaseComponentZone } from '@app/component-layout/ComponentLayout';
import { resolvePageTarget } from '../anchors/targets';
import type { SceneVideo } from './model';
import { createSceneWidthResizeObserver } from '../observerPolicy';

function createOverlayFrame(element: HTMLElement, removed: () => void) {
  const viewport = element.parentElement, track = viewport?.parentElement;
  if (!viewport?.hasAttribute('data-component-content-zone') || !track?.hasAttribute('data-component-scroll-zone')) {
    throw new Error('Выберите корень компонента с зоной прокрутки. Для отдельного элемента списка добавьте ComponentScrollZones.');
  }
  const trackStyle = track.getAttribute('style'), viewportStyle = viewport.getAttribute('style'), initialInert = viewport.inert;
  const progressAttributes = ['data-scene-anchor-state', 'data-scene-content-mode'].map(name => [name, viewport.getAttribute(name)] as const);
  let disposed = false;
  const restoreStyle = (node: HTMLElement, value: string | null) => { if (value === null) node.removeAttribute('style'); else node.setAttribute('style', value); };
  const unlease = leaseComponentZone(track, () => release(true));
  function release(notify: boolean) {
    if (disposed) return;
    disposed = true; unlease();
    restoreStyle(track!, trackStyle); restoreStyle(viewport!, viewportStyle);
    for (const [name, value] of progressAttributes) {
      if (value === null) viewport!.removeAttribute(name); else viewport!.setAttribute(name, value);
    }
    viewport!.inert = initialInert;
    track!.removeAttribute('data-scene-video-section'); viewport!.removeAttribute('data-scene-video-window');
    if (notify) removed();
  }
  track.dataset.sceneVideoSection = 'true'; viewport.dataset.sceneVideoWindow = 'true';
  track.style.display = 'contents';
  Object.assign(viewport.style, { position: 'absolute', display: 'flow-root', overflow: 'hidden', boxSizing: 'border-box', margin: '0px', transform: 'none', clipPath: 'none', visibility: 'hidden' });
  viewport.inert = true;
  return {
    viewport,
    get valid() { return !disposed && element.parentElement === viewport && track.isConnected; },
    place(rect: DOMRect, zIndex: number, cssHeight?: string) {
      if (disposed) return;
      const parent = (viewport.offsetParent ?? document.scrollingElement ?? document.documentElement) as HTMLElement, parentRect = parent.getBoundingClientRect();
      const top = rect.top - parentRect.top + parent.scrollTop - parent.clientTop, left = rect.left - parentRect.left + parent.scrollLeft - parent.clientLeft, height = cssHeight ?? `${rect.height}px`;
      Object.assign(viewport.style, { top: `${top}px`, left: `${left}px`, width: `${rect.width}px`, height, maxHeight: height, zIndex: String(zIndex) });
    },
    present(progress: number, state: 'before' | 'active' | 'after', mode: 'continuous' | 'switch', visible: boolean, interactive: boolean) {
      if (disposed) return;
      const value = String(Math.round(Math.max(0, Math.min(1, progress)) * 100000) / 100000);
      if (viewport.style.getPropertyValue('--scene-anchor-progress') !== value) viewport.style.setProperty('--scene-anchor-progress', value);
      if (viewport.dataset.sceneAnchorState !== state) viewport.dataset.sceneAnchorState = state;
      if (viewport.dataset.sceneContentMode !== mode) viewport.dataset.sceneContentMode = mode;
      const visibility = visible ? 'visible' : 'hidden';
      if (viewport.style.visibility !== visibility) viewport.style.visibility = visibility;
      if (viewport.inert !== !interactive) viewport.inert = !interactive;
    },
    dispose: () => release(false),
  };
}

/** Time-only overlays: native document scrolling, no tracks, transforms or media backdrop. */
export function controlVideoOverlayLayout(video: SceneVideo, resized: () => void, canvas: HTMLCanvasElement) {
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
  const frames: ReturnType<typeof createOverlayFrame>[] = [];
  try { blocks.forEach(block => frames.push(createOverlayFrame(block, resized))); }
  catch (error) { frames.forEach(frame => frame.dispose()); throw error; }
  const cssHeight = canvas.closest('[data-scene-canvas]')?.getAttribute('data-scene-height') || undefined, times = anchors.map(anchor => anchor.time);
  let currentTime = video.start, geometry = '', autoplaySlide: HTMLElement | undefined, cssVisible = true, visibilityDirty = true, ownerZ = 0;
  const visibilityObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => { visibilityDirty = true; resized(); });
  for (let node: HTMLElement | null = canvas; node; node = node.parentElement) visibilityObserver?.observe(node, { attributes: true, attributeFilter: ['style', 'class', 'hidden', 'inert'] });
  function measureVisibility() {
    cssVisible = true;
    for (let node: HTMLElement | null = canvas; node; node = node.parentElement) {
      const visibility = getComputedStyle(node).visibility;
      if (visibility === 'hidden' || visibility === 'collapse') { cssVisible = false; break; }
    }
    const ownerZone = canvas.closest('[data-scene-player-owned]')?.parentElement;
    ownerZ = ownerZone ? Number.parseInt(getComputedStyle(ownerZone).zIndex, 10) || 0 : 0;
    visibilityDirty = false;
  }
  function syncContent(time = currentTime) {
    currentTime = time;
    if (!frames.length) { autoplaySlide = undefined; return false; }
    if (visibilityDirty) measureVisibility();
    const rect = canvas.getBoundingClientRect();
    let current = time < times[0] ? -1 : 0;
    while (current + 1 < times.length && time >= times[current + 1]) current++;
    const underlay = current > 0 && anchors[current]?.autoplay ? current - 1 : -1;
    const playerVisible = cssVisible && rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0;
    autoplaySlide = playerVisible && anchors[current]?.autoplay ? blocks[current] : undefined;
    const nextGeometry = [rect.left + window.scrollX, rect.top + window.scrollY, rect.width, cssHeight ? 0 : rect.height, current, ownerZ].join(':');
    if (geometry !== nextGeometry) {
      geometry = nextGeometry;
      frames.forEach((frame, index) => frame.place(rect, ownerZ + (anchors[index].zIndex ?? 1) + (index === current && underlay >= 0 ? 1 : 0), cssHeight));
    }
    frames.forEach((frame, index) => {
      const end = times[index + 1] ?? video.end;
      const progress = end > times[index] ? (time - times[index]) / (end - times[index]) : time >= times[index] ? 1 : 0;
      const state = time < times[index] ? 'before' : progress >= 1 ? 'after' : 'active';
      frame.present(progress, state, video.contentMode ?? 'continuous', cssVisible && (index === current || index === underlay), cssVisible && index === current);
    });
    return false;
  }
  const observer = createSceneWidthResizeObserver(resized);
  observer?.observe(canvas); blocks.forEach(block => observer?.observe(block));
  return {
    blocks,
    autoplayBlocks: blocks.filter((_, index) => anchors[index].autoplay),
    autoplaySlide: () => autoplaySlide,
    syncContent,
    get valid() { return canvas.isConnected && frames.every(frame => frame.valid); },
    refresh() { visibilityDirty = true; geometry = ''; syncContent(); return ''; },
    dispose() { observer?.disconnect(); visibilityObserver?.disconnect(); frames.forEach(frame => frame.dispose()); },
  };
}
