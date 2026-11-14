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
  let disposed = false, observer: MutationObserver | undefined;
  const unlease = leaseComponentZone(track, () => release(true));
  function restoreStyle(node: HTMLElement, value: string | null) {
    if (value === null) node.removeAttribute('style'); else node.setAttribute('style', value);
  }
  function release(notify: boolean) {
    if (disposed) return;
    disposed = true; observer?.disconnect(); unlease();
    restoreStyle(track!, trackStyle); restoreStyle(viewport!, viewportStyle);
    viewport!.scrollTop = scrollTop;
    track!.removeAttribute('data-scene-video-section'); viewport!.removeAttribute('data-scene-video-window');
    if (notify) removed();
  }
  track.dataset.sceneVideoSection = 'true'; viewport.dataset.sceneVideoWindow = 'true';
  Object.assign(track.style, { position: 'relative', display: 'flow-root', flexShrink: '0', boxSizing: 'border-box', minWidth: '0' });
  Object.assign(viewport.style, { position: 'sticky', top: '0px', overflow: 'hidden', boxSizing: 'border-box', display: 'flow-root', scrollBehavior: 'auto', overflowAnchor: 'none' });
  observer = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(() => {
    if (element.parentElement !== viewport || !track.isConnected) release(true);
  });
  observer?.observe(viewport, { childList: true }); observer?.observe(parent, { childList: true });
  return {
    element, track, viewport,
    get valid() { return !disposed && element.parentElement === viewport && track.isConnected; },
    resize(distance: number, height: number, zIndex: number) {
      if (disposed) return;
      // Contain sticky inside its own interval: overlapping tails also overlap the text.
      // Short intervals get a smaller window rather than spilling into the next section.
      const trackHeight = distance > 0 ? distance : height;
      const windowHeight = Math.min(height, trackHeight);
      track.style.height = `${trackHeight}px`;
      track.style.marginBottom = '0px';
      track.style.zIndex = String(zIndex);
      viewport.style.overflowY = distance > 0 ? 'hidden' : 'auto';
      viewport.style.height = `${windowHeight}px`; viewport.style.maxHeight = `${windowHeight}px`;
    },
    progress(value: number) {
      if (disposed) return;
      const top = Math.max(0, Math.min(1, value)) * Math.max(0, viewport.scrollHeight - viewport.clientHeight);
      if (Math.abs(viewport.scrollTop - top) > .1) viewport.scrollTop = top;
    },
    dispose: () => release(false),
  };
}
