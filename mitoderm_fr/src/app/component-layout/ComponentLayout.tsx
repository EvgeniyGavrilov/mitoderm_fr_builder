import { createContext, createElement, useContext, useLayoutEffect, useRef, type ReactNode } from 'react';

const Provided = createContext(false);
const releases = new WeakMap<HTMLElement, () => void>();

/** Register the active layout lease, so React unmount releases it synchronously. */
export function leaseComponentZone(zone: HTMLElement, release: () => void) {
  if (releases.has(zone)) throw new Error('Зона компонента уже управляется другим видео.');
  releases.set(zone, release);
  return () => { if (releases.get(zone) === release) releases.delete(zone); };
}

/** Always creates an independent pair; also usable for separately anchored list items. */
export function ComponentScrollZones({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const zone = ref.current!;
    return () => releases.get(zone)?.();
  }, []);
  // Custom tags avoid introducing block-only HTML tags around inline components.
  // React owns this structure throughout its lifetime; video only leases styles.
  return createElement('mito-scroll-zone', { ref, 'data-component-scroll-zone': '', style: { display: 'contents' } },
    createElement('mito-content-zone', { 'data-component-content-zone': '', style: { display: 'contents' } },
      <Provided.Provider value>{children}</Provided.Provider>));
}

/** Template boundary; the public version facade already provides the same zones. */
export function ComponentLayout({ children }: { children: ReactNode }) {
  return useContext(Provided) ? <>{children}</> : <ComponentScrollZones>{children}</ComponentScrollZones>;
}

/** Transparent only for root discovery, including editor markers and nested facades. */
export function componentLayoutRoots(element: Element): Element[] {
  return element.matches('[data-component-scroll-zone], [data-component-content-zone]')
    ? Array.from(element.children).flatMap(componentLayoutRoots) : [element];
}
