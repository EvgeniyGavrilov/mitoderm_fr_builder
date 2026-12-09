import { useEffect, useState, type RefObject } from 'react';

export interface AnchorMenuItem { id: string; name: string; selector: string; sceneSelector?: string; resetOnExit?: boolean }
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
    return [{ id: anchor.id, section, contentZone, scrollZone }];
  });
}

/** Observes visibility only. Navigation and page readiness belong to the caller. */
export function useAnchorScrollSpy(nav: RefObject<HTMLElement | null>, items: readonly AnchorMenuItem[], headerSelector: string) {
  const [active, setActive] = useState<string | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [menuHeight, setMenuHeight] = useState(0);
  useEffect(() => {
    let frame = 0, disposed = false, targetsDirty = true, margin = '';
    let selected: string | null = null, header: Element | undefined;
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
      setHeaderHeight(Math.max(0, header?.getBoundingClientRect().bottom ?? 0));
      const rect = nav.current.getBoundingClientRect();
      setMenuHeight(Number.isFinite(rect.height) ? Math.max(0, rect.height) : 0);
      const y = Math.max(0, rect.bottom) + 1;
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

      // IO reports geometric intersections, not which overlapping element is on
      // top. One hit at the reading line also detects ordinary unassigned content.
      const hit = document.elementsFromPoint?.(window.innerWidth / 2, y).find(element =>
        !nav.current!.contains(element) && !element.closest(EDITOR_SELECTOR) && !element.closest('[inert]'));
      // Content windows can be fixed/transformed ahead of their physical track.
      // Activation starts at the viewport top, independently of the menu height.
      const reached = targets.filter(target => {
        const trackRect = target.scrollZone?.getBoundingClientRect();
        // Neutral display:contents wrappers have no box; use the section itself.
        const top = trackRect && trackRect.height > 0 ? trackRect.top : target.section.getBoundingClientRect().top;
        return top <= 0;
      });
      let nextActive: string | null = null;
      if (hit) {
        nextActive = reached.find(target => target.section.contains(hit))?.id ?? null;
        if (!nextActive) {
          const owners = reached.filter(target => hit === target.contentZone || hit === target.scrollZone);
          if (owners.length === 1) nextActive = owners[0].id;
        }
      }
      if (!nextActive && (!hit || targets.some(target => hit.contains(target.section)))) {
        const visible = reached.filter(target => {
          const entry = entries.get(target.section);
          return entry?.isIntersecting && entry.intersectionRect.height > 0 && entry.intersectionRect.width > 0 &&
            !target.section.closest('[inert]');
        });
        // At a background gap keep the current section only while it is actually
        // intersecting. Otherwise choose the uppermost section that reached the
        // viewport top, with configuration order breaking ties.
        nextActive = visible.find(target => target.id === selected)?.id ?? visible.sort((a, b) =>
          entries.get(a.section)!.intersectionRect.top - entries.get(b.section)!.intersectionRect.top)[0]?.id ?? null;
      }
      selected = nextActive;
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
      attributeFilter: ['style', 'class', 'hidden', 'inert', 'id', 'data-scene-node'] });
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    measure();
    return () => {
      disposed = true; cancelAnimationFrame(frame); resize?.disconnect(); intersection?.disconnect(); mutation.disconnect();
      window.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule);
    };
  }, [nav, items, headerSelector]);
  return { active, headerHeight, menuHeight };
}
