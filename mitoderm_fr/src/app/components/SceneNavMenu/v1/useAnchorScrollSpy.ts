import { useEffect, useState, type RefObject } from 'react';
import { sceneMenuOffset } from './sceneBounds';

export interface AnchorMenuItem { id: string; name: string; selector: string; resetOnExit?: boolean }
const EDITOR_SELECTOR = '[data-editor-tools], .scene-editor, .version-control-overlay, [data-component-builder]';
function uniqueTarget(selector: string): Element | undefined {
  try {
    const matches = [...document.querySelectorAll(selector)].filter(element => !element.closest(EDITOR_SELECTOR));
    return matches.length === 1 ? matches[0] : undefined;
  } catch { return undefined; }
}
function resolveTargets(items: readonly AnchorMenuItem[]) {
  return items.flatMap(anchor => {
    const section = uniqueTarget(anchor.selector);
    if (!section) return [];
    const parent = section.parentElement;
    const contentZone = parent?.matches('[data-component-content-zone]') ? parent : null;
    const scrollZone = contentZone?.parentElement?.matches('[data-component-scroll-zone]') ? contentZone.parentElement : null;
    return [{ id: anchor.id, resetOnExit: anchor.resetOnExit === true, section, contentZone, scrollZone }];
  });
}

/** Observes visibility only. Navigation and page readiness belong to the caller. */
export function useAnchorScrollSpy(nav: RefObject<HTMLElement | null>, items: readonly AnchorMenuItem[], headerSelector: string, constrainToScene = false) {
  const [active, setActive] = useState<string | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [menuHeight, setMenuHeight] = useState(0);
  const [bounds, setBounds] = useState<{ visible: boolean; offset: number } | null>(null);
  useEffect(() => {
    let frame = 0, disposed = false, targetsDirty = true, margin = '';
    let header: Element | undefined;
    let targets: ReturnType<typeof resolveTargets> = [];
    let intersection: IntersectionObserver | undefined;
    const entries = new Map<Element, IntersectionObserverEntry>();
    const schedule = () => { if (!disposed && !frame) frame = requestAnimationFrame(measure); };
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule);
    if (nav.current) resize?.observe(nav.current);

    function measure() {
      frame = 0;
      if (disposed || !nav.current) return;
      let targetsChanged = false;
      if (targetsDirty) {
        targetsDirty = false;
        const next = resolveTargets(items);
        targetsChanged = next.length !== targets.length || next.some((target, i) =>
          target.section !== targets[i]?.section || target.contentZone !== targets[i]?.contentZone || target.scrollZone !== targets[i]?.scrollZone);
        if (targetsChanged) {
          targets.forEach(target => resize?.unobserve(target.section));
          next.forEach(target => resize?.observe(target.section));
        }
        targets = next;
        const nextHeader = uniqueTarget(headerSelector);
        if (nextHeader !== header) {
          if (header) resize?.unobserve(header);
          header = nextHeader;
          if (header) resize?.observe(header);
        }
      }
      const headerBottom = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
      setHeaderHeight(headerBottom);
      setMenuHeight(nav.current.offsetHeight);
      const firstTrack = targets[0]?.scrollZone, lastTrack = targets.at(-1)?.scrollZone;
      const bounded = constrainToScene && targets.length === items.length && firstTrack?.hasAttribute('data-scene-video-section') && lastTrack?.hasAttribute('data-scene-video-section');
      const nextBounds = bounded ? sceneMenuOffset(firstTrack.getBoundingClientRect().top, lastTrack.getBoundingClientRect().bottom, headerBottom + 12, nav.current.offsetHeight) : null;
      setBounds(previous => previous?.visible === nextBounds?.visible && previous?.offset === nextBounds?.offset ? previous : nextBounds);
      const y = Math.max(0, nav.current.getBoundingClientRect().bottom) + 1;
      const nextMargin = `-${Math.ceil(y)}px 0px 0px 0px`;
      if (typeof IntersectionObserver !== 'undefined' && (!intersection || targetsChanged || nextMargin !== margin)) {
        intersection?.disconnect(); entries.clear(); margin = nextMargin;
        const next = new IntersectionObserver(changes => {
          if (disposed || intersection !== next) return;
          changes.forEach(entry => entries.set(entry.target, entry));
          schedule();
        }, { rootMargin: margin, threshold: [0, 0.01] });
        intersection = next;
        // Observe the section inside its clipping window, not the tall physical
        // scroll track. The browser accounts for ancestor clips and transforms.
        targets.forEach(target => next.observe(target.section));
      }

      // Prefer the physical video track: a fixed content window can enter the
      // viewport before the page actually reaches its section.
      const reached = targets.flatMap((target, index) => {
        if (!target.section.isConnected || target.section.closest('[hidden]')) return [];
        const track = target.scrollZone?.getBoundingClientRect();
        const rect = track && track.height > 0 ? track : target.section.getBoundingClientRect();
        return rect.top <= 0 ? [{ target, rect, index }] : [];
      }).sort((a, b) => b.rect.top - a.rect.top || a.index - b.index);
      const current = reached[0];
      const nextActive = current && (!current.target.resetOnExit || current.rect.bottom > 0)
        ? current.target.id : null;
      setActive(previous => previous === nextActive ? previous : nextActive);
    }

    const mutation = new MutationObserver(records => {
      const relevant = records.filter(record => record.target instanceof Element &&
        !nav.current?.contains(record.target) && !record.target.closest(EDITOR_SELECTOR));
      if (!relevant.length) return;
      if (relevant.some(record => record.type === 'childList' || ['id', 'class', 'data-scene-node'].includes(record.attributeName ?? ''))) targetsDirty = true;
      schedule();
    });
    mutation.observe(document.body, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['style', 'class', 'hidden', 'inert', 'id', 'data-scene-node', 'data-scene-video-section'] });
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    measure();
    return () => {
      disposed = true; cancelAnimationFrame(frame); resize?.disconnect(); intersection?.disconnect(); mutation.disconnect();
      window.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule);
    };
  }, [nav, items, headerSelector, constrainToScene]);
  return { active, headerHeight, menuHeight, bounds };
}
