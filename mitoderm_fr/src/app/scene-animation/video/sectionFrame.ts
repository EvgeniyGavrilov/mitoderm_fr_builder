import { leaseComponentZone } from '@app/component-layout/ComponentLayout';

/** Activate React-owned zones; never reparent content or patch DOM methods. */
export function createSectionFrame(element: HTMLElement, removed: () => void) {
  const viewport = element.parentElement;
  const track = viewport?.parentElement;
  if (!viewport?.hasAttribute('data-component-content-zone') || !track?.hasAttribute('data-component-scroll-zone')) {
    throw new Error('Выберите корень компонента с зоной прокрутки. Для отдельного элемента списка добавьте ComponentScrollZones.');
  }
  const parent = track.parentElement;
  if (!parent) throw new Error('Компонент ещё не подключён к странице.');
  const trackStyle = track.getAttribute('style'), viewportStyle = viewport.getAttribute('style'), scrollTop = viewport.scrollTop;
  const inert = viewport.inert;
  let disposed = false, observer: MutationObserver | undefined;
  const unlease = leaseComponentZone(track, () => release(true));
  function restoreStyle(node: HTMLElement, value: string | null) {
    if (value === null) node.removeAttribute('style'); else node.setAttribute('style', value);
  }
  function release(notify: boolean) {
    if (disposed) return;
    disposed = true; observer?.disconnect(); unlease();
    restoreStyle(track!, trackStyle); restoreStyle(viewport!, viewportStyle);
    viewport!.inert = inert;
    viewport!.scrollTop = scrollTop;
    track!.removeAttribute('data-scene-video-section'); viewport!.removeAttribute('data-scene-video-window');
    if (notify) removed();
  }
  track.dataset.sceneVideoSection = 'true'; viewport.dataset.sceneVideoWindow = 'true';
  Object.assign(track.style, { position: 'relative', display: 'flow-root', flexShrink: '0', boxSizing: 'border-box', minWidth: '0' });
  Object.assign(viewport.style, { position: 'absolute', top: '0px', width: '100%', overflow: 'hidden', boxSizing: 'border-box', display: 'flow-root', scrollBehavior: 'auto', overflowAnchor: 'none' });
  observer = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(() => {
    if (element.parentElement !== viewport || !track.isConnected) release(true);
  });
  observer?.observe(viewport, { childList: true }); observer?.observe(parent, { childList: true });
  return {
    element, track, viewport,
    get valid() { return !disposed && element.parentElement === viewport && track.isConnected; },
    resize(distance: number, height: number, zIndex: number) {
      if (disposed) return;
      // Physical tracks keep anchor distances; content follows a virtual document.
      track.style.marginBottom = '0px';
      track.style.zIndex = String(zIndex);
      // Only video progress writes scrollTop. Never create a native inner scroller,
      // including at the terminal anchor; wheel/touch continue to the outer scroller.
      viewport.style.overflowY = 'hidden';
      viewport.style.height = `${height}px`; viewport.style.maxHeight = `${height}px`;
      viewport.style.marginBottom = '0px';
      // After the final video time, reserve natural space for ALL remaining text
      // before ordinary page content. Measure after setting the window size.
      track.style.height = `${distance > 0 ? distance : Math.max(height, viewport.scrollHeight)}px`;
    },
    place(scroll: number, top: number, origin: number, height: number) {
      if (disposed) return;
      const y = Math.max(-height, Math.min(height, top));
      viewport.style.transform = `translateY(${origin + y}px)`;
      // Clip only what has physically passed the shared viewport edge. No fades
      // or visibility switches: outgoing and incoming windows can coexist.
      viewport.style.clipPath = `inset(${Math.max(0, -y)}px 0px ${Math.max(0, y)}px 0px)`;
      viewport.inert = Math.abs(top) >= height ? true : inert;
      if (Math.abs(viewport.scrollTop - scroll) > .1) viewport.scrollTop = scroll;
    },
    dispose: () => release(false),
  };
}
