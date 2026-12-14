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
  for (let node: HTMLElement | null = track; node; node = node.parentElement) {
    const css = getComputedStyle(node);
    if ((css.transform && css.transform !== 'none') || (css.filter && css.filter !== 'none') ||
      (css.perspective && css.perspective !== 'none') || /paint|layout|strict|content/.test(css.contain) ||
      /transform|filter|perspective/.test(css.willChange)) {
      throw new Error('Родитель контента видео использует transform, filter или contain. Уберите их с обёртки, чтобы окно контента закреплялось относительно экрана.');
    }
  }
  const trackStyle = track.getAttribute('style'), viewportStyle = viewport.getAttribute('style'), scrollTop = viewport.scrollTop;
  const inert = viewport.inert;
  const progressAttributes = ['data-scene-anchor-state', 'data-scene-content-mode'].map(name => [name, viewport.getAttribute(name)] as const);
  let disposed = false, observer: MutationObserver | undefined;
  const unlease = leaseComponentZone(track, () => release(true));
  function restoreStyle(node: HTMLElement, value: string | null) {
    if (value === null) node.removeAttribute('style'); else node.setAttribute('style', value);
  }
  function release(notify: boolean) {
    if (disposed) return;
    disposed = true; observer?.disconnect(); unlease();
    restoreStyle(track!, trackStyle); restoreStyle(viewport!, viewportStyle);
    for (const [name, value] of progressAttributes) {
      if (value === null) viewport!.removeAttribute(name); else viewport!.setAttribute(name, value);
    }
    viewport!.inert = inert;
    viewport!.scrollTop = scrollTop;
    track!.removeAttribute('data-scene-video-section'); viewport!.removeAttribute('data-scene-video-window');
    if (notify) removed();
  }
  track.dataset.sceneVideoSection = 'true'; viewport.dataset.sceneVideoWindow = 'true';
  Object.assign(track.style, { position: 'relative', display: 'flow-root', flexShrink: '0', boxSizing: 'border-box', minWidth: '0' });
  Object.assign(viewport.style, { position: 'fixed', top: '0px', overflow: 'hidden', boxSizing: 'border-box', display: 'flow-root', scrollBehavior: 'auto', overflowAnchor: 'none' });
  observer = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(() => {
    if (element.parentElement !== viewport || !track.isConnected) release(true);
  });
  observer?.observe(viewport, { childList: true }); observer?.observe(parent, { childList: true });
  return {
    element, track, viewport,
    get valid() { return !disposed && element.parentElement === viewport && track.isConnected; },
    // Publish only data. Components own opacity/transforms and other visual effects.
    publishProgress(progress: number, state: 'before' | 'active' | 'after', mode: 'continuous' | 'switch') {
      if (disposed) return;
      const value = String(Math.round(Math.max(0, Math.min(1, progress)) * 100000) / 100000);
      if (viewport.style.getPropertyValue('--scene-anchor-progress') !== value) viewport.style.setProperty('--scene-anchor-progress', value);
      if (viewport.dataset.sceneAnchorState !== state) viewport.dataset.sceneAnchorState = state;
      if (viewport.dataset.sceneContentMode !== mode) viewport.dataset.sceneContentMode = mode;
    },
    resize(distance: number, height: number, zIndex: number) {
      if (disposed) return;
      // Physical tracks keep anchor distances; content follows a virtual document.
      track.style.marginBottom = '0px';
      track.style.zIndex = String(zIndex);
      // Only video progress writes scrollTop. Never create a native inner scroller,
      // including at the terminal anchor; wheel/touch continue to the outer scroller.
      viewport.style.overflowY = 'hidden';
      const rect = track.getBoundingClientRect();
      viewport.style.left = `${rect.left}px`; viewport.style.width = `${rect.width}px`;
      viewport.style.height = `${height}px`; viewport.style.maxHeight = `${height}px`;
      viewport.style.marginBottom = '0px';
      // After the final video time, reserve natural space for ALL remaining text
      // before ordinary page content. Measure after setting the window size.
      track.style.height = `${distance > 0 ? distance : Math.max(height, viewport.scrollHeight)}px`;
    },
    resizePlayer(rect: DOMRect, zIndex: number) {
      if (disposed) return;
      // The player itself occupies page space. Assigned sections contribute no
      // scroll tracks; their React-owned windows follow its screen rectangle.
      track.style.display = 'contents';
      Object.assign(viewport.style, { left: `${rect.left}px`, width: `${rect.width}px`, height: `${rect.height}px`, maxHeight: `${rect.height}px`, margin: '0px', zIndex: String(zIndex),
        visibility: rect.width <= 0 || rect.height <= 0 || rect.top >= window.innerHeight || rect.bottom <= 0 ? 'hidden' : 'visible' });
    },
    place(scroll: number, top: number, origin: number, height: number, visibleHeight = height, left?: number, width?: number) {
      if (disposed) return;
      const y = Math.max(-height, Math.min(height, top));
      if (left !== undefined) viewport.style.left = `${left}px`;
      if (width !== undefined) viewport.style.width = `${width}px`;
      viewport.style.transform = `translateY(${origin + y}px)`;
      // Clip only what has physically passed the shared viewport edge. No fades
      // or visibility switches: outgoing and incoming windows can coexist.
      viewport.style.clipPath = `inset(${Math.max(0, -y)}px 0px ${Math.max(0, y + height - visibleHeight)}px 0px)`;
      viewport.inert = top <= -height || top >= visibleHeight ? true : inert;
      if (Math.abs(viewport.scrollTop - scroll) > .1) viewport.scrollTop = scroll;
    },
    dispose: () => release(false),
  };
}
