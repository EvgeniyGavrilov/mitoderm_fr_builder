import type { Anchor } from './model';
import { resolvePageTarget } from './anchors/targets';
import { scrollAnchorGeometry } from './anchors/scrollGeometry';

export interface ScrollViewport { top: number; left: number; width: number; height: number }
/** Shared scrollport for both ends, including the editor's nested scrolling canvas. */
export function scrollViewport(start: Element, end: Element = start): ScrollViewport {
  for (let parent = start.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (parent.contains(end) && /(auto|scroll)/.test(style.overflowY || style.overflow) && parent.scrollHeight > parent.clientHeight) {
      const rect = parent.getBoundingClientRect();
      const scaleX = rect.width > 0 ? rect.width / (parent.offsetWidth || parent.clientWidth) : 1;
      const scaleY = rect.height > 0 ? rect.height / (parent.offsetHeight || parent.clientHeight) : 1;
      return { top: rect.top + parent.clientTop * scaleY, left: rect.left + parent.clientLeft * scaleX, width: parent.clientWidth * scaleX, height: parent.clientHeight * scaleY };
    }
  }
  return { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight };
}

export function rangeProgress(startTop: number, endTop: number, viewport: ScrollViewport, startViewport = 0, endViewport = 1): number | undefined {
  const numerator = viewport.top + startViewport * viewport.height - startTop;
  const distance = endTop - startTop + (startViewport - endViewport) * viewport.height;
  // Missing/reversed/collapsed ranges cannot drive a meaningful scroll animation.
  return distance > .5 ? numerator / distance : undefined;
}
export function readAnchor(anchor: Anchor): { progress: number; viewport: ScrollViewport } | undefined {
  try {
    const start = scrollAnchorGeometry(resolvePageTarget(anchor.selector));
    const end = anchor.endSelector ? scrollAnchorGeometry(resolvePageTarget(anchor.endSelector)) : start;
    const viewport = scrollViewport(start.element, end.element);
    if (viewport.height <= 0) return;
    const rect = start.rect;
    const progress = anchor.endSelector
      ? rangeProgress(rect.top, end.rect.top, viewport, anchor.startViewport ?? 0, anchor.endViewport ?? 1)
      : (viewport.top + viewport.height - rect.top) / (viewport.height + rect.height);
    return progress !== undefined && Number.isFinite(progress) ? { progress, viewport } : undefined;
  } catch { return; }
}

/** Settings/tree scrolling does not move page anchors. Keep nested page scrollports working. */
export function isSceneEditorScroll(event: Event): boolean {
  return event.target instanceof Element && Boolean(event.target.closest('.scene-editor'));
}
