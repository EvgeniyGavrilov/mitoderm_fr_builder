import { componentLayoutRoots } from '@app/component-layout/ComponentLayout';

const transient = '[data-page-hidden-preview="true"], [hidden], .version-control-overlay, [data-editor-tools]';

function canAnchor(node: Element) {
  if (node === document.body || node === document.documentElement || node.closest(transient)) return false;
  // Page/layout containers span several blocks; their own top does not track
  // the content moving inside them. Prefer a concrete implementation element.
  if (node.querySelector('[data-component-content-zone]')) return false;
  const rect = node.getBoundingClientRect();
  if (!rect.width || !rect.height) return false;
  for (let parent: Element | null = node; parent && parent !== document.body; parent = parent.parentElement) {
    const position = getComputedStyle(parent).position;
    if (position === 'fixed' || position === 'sticky') return false;
  }
  return true;
}

function findAnchor() {
  if (typeof document.elementsFromPoint === 'function') {
    for (const y of [1, window.innerHeight / 2, window.innerHeight - 1]) {
      for (const x of [window.innerWidth / 2, window.innerWidth / 4, window.innerWidth * 3 / 4]) {
        const node = document.elementsFromPoint(x, y).find(canAnchor);
        if (node) return node;
      }
    }
  }
  // The entire viewport may be occupied by a preview that is about to disappear.
  // In that case retain the closest surviving component, subject to scroll limits.
  return Array.from(document.querySelectorAll('[data-component-content-zone]'))
    .flatMap(zone => Array.from(zone.children).flatMap(componentLayoutRoots))
    .filter(canAnchor)
    .sort((a, b) => distance(a) - distance(b))[0];
}

function distance(node: Element) {
  const rect = node.getBoundingClientRect();
  return rect.bottom < 0 ? -rect.bottom : Math.max(0, rect.top);
}

/** Capture before a synchronous reveal/hide commit; restore before the browser paints. */
export function capturePageScroll() {
  const anchor = findAnchor();
  const top = anchor?.getBoundingClientRect().top;
  const scrollY = window.scrollY;
  const containers: { node: HTMLElement; offset: number }[] = [];
  for (let node = anchor?.parentElement; node && node !== document.body; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight && /auto|scroll|overlay/.test(getComputedStyle(node).overflowY)) {
      containers.push({ node, offset: anchor!.getBoundingClientRect().top - node.getBoundingClientRect().top });
    }
  }
  return () => {
    if (anchor?.isConnected && top !== undefined) {
      // Compensate inner scrollers relative to their own viewport first.
      for (const { node, offset } of containers) {
        const delta = anchor.getBoundingClientRect().top - node.getBoundingClientRect().top - offset;
        if (Math.abs(delta) > 0.5) node.scrollBy({ top: delta, behavior: 'instant' });
      }
      const delta = anchor.getBoundingClientRect().top - top;
      if (Math.abs(delta) > 0.5) window.scrollBy({ top: delta, behavior: 'instant' });
    } else if (window.scrollY !== scrollY) {
      window.scrollTo({ top: scrollY, behavior: 'instant' });
    }
  };
}
