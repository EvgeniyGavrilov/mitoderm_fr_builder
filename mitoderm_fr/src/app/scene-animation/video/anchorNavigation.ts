import { EDITOR_SELECTOR, isPageElement, resolvePageTarget } from '../anchors/targets';
import type { VideoAnchor } from './model';

/** Shared RAF drives navigation; cap long gaps when returning to a background tab. */
export function stepAnchorScroll(position: number, destination: number, speed: number, elapsedMs: number) {
  const step = speed * Math.max(0, Math.min(64, elapsedMs)) / 1000;
  return position + Math.sign(destination - position) * Math.min(Math.abs(destination - position), step);
}
export function findNavigationAnchor(event: MouseEvent, anchors: VideoAnchor[]) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const target = event.target;
  if (!(target instanceof Element) || target.closest(`${EDITOR_SELECTOR},[inert],:disabled,[aria-disabled="true"]`)) return;
  let selected: VideoAnchor | undefined, closest: Element | undefined;
  for (const anchor of anchors) {
    if (!anchor.navigation?.selector) continue;
    let match: Element | null;
    try { match = target.closest(anchor.navigation.selector); } catch { continue; }
    if (match && isPageElement(match) && (!closest || closest.contains(match))) { closest = match; selected = anchor; }
  }
  return selected;
}
export function anchorHash(anchor: VideoAnchor) {
  try { const target = resolvePageTarget(anchor.selector); if (target.id) return target.id; } catch { /* The stable scene id remains shareable. */ }
  return anchor.id;
}
export function findHashAnchor(hash: string, anchors: VideoAnchor[]) {
  let id = hash.replace(/^#/, '');
  try { id = decodeURIComponent(id); } catch { return; }
  if (!id) return;
  return anchors.find(anchor => anchor.id === id) ?? anchors.find(anchor => {
    try { return resolvePageTarget(anchor.selector).id === id; } catch { return false; }
  });
}
