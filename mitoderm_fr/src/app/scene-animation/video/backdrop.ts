export const VIDEO_VIEWPORT_EVENT = 'scene-video-viewport';
interface BackdropViewport { width: number; height: number; visible: boolean }
const viewports = new WeakMap<HTMLCanvasElement, BackdropViewport>();
export const videoBackdropViewport = (canvas: HTMLCanvasElement) => viewports.get(canvas);
export interface SceneVisibleRegion { left: number; top: number; right: number; bottom: number }
const regions = new WeakMap<HTMLElement, () => SceneVisibleRegion>();
/** Resolve a launcher's own scene, including the sections controlled by its video. */
export function videoBackdropRegion(element: HTMLElement): SceneVisibleRegion | undefined {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    const region = regions.get(node); if (region) return region();
  }
}

// Several scenes can share a parent. Restore its styles only after the last owner exits.
const styles = new WeakMap<HTMLElement, Map<string, { count: number; value: string; priority: string; applied: string }>>();
function leaseStyle(element: HTMLElement, key: string, value: string) {
  let entries = styles.get(element); if (!entries) { entries = new Map(); styles.set(element, entries); }
  let entry = entries.get(key);
  if (entry) entry.count++;
  else {
    entry = { count: 1, value: element.style.getPropertyValue(key), priority: element.style.getPropertyPriority(key), applied: value };
    entries.set(key, entry); element.style.setProperty(key, value);
  }
  const saved = entry, currentEntries = entries;
  return () => {
    if (--saved.count) return;
    if (element.style.getPropertyValue(key) === saved.applied) {
      if (saved.value) element.style.setProperty(key, saved.value, saved.priority); else element.style.removeProperty(key);
    }
    currentEntries.delete(key); if (!currentEntries.size) styles.delete(element);
  };
}

/** The renderer owns canvas. React's component roots and anchor sections never move. */
export function createVideoBackdrop(canvas: HTMLCanvasElement, blocks: HTMLElement[], scrollport: HTMLElement | null, className: string, stickyExit = false, extendToTop = false, media?: HTMLVideoElement, fixedViewportHeight?: number) {
  const host = canvas.parentElement;
  if (!host) throw new Error('Canvas видео ещё не подключён к странице.');
  let parent: HTMLElement | null = host;
  while (parent && !blocks.every(block => parent!.contains(block))) parent = parent.parentElement;
  if (!parent || blocks.some(block => block.contains(canvas))) throw new Error('Для фона выберите секции вне компонента с canvas.');
  let source = host;
  while (source.parentElement && source.parentElement !== parent) source = source.parentElement;
  if (source === parent || blocks.some(block => source.contains(block))) throw new Error('Не удалось отделить компонент canvas от секций видео.');
  // Neutral component zones have no box. Measure the nearest actual layout box.
  while (parent && getComputedStyle(parent).display === 'contents') parent = parent.parentElement;
  if (!parent) throw new Error('Для фонового слоя нужен контейнер страницы.');
  for (let node: HTMLElement | null = parent; node; node = node.parentElement) {
    const css = getComputedStyle(node);
    if ((css.transform && css.transform !== 'none') || (css.filter && css.filter !== 'none') || (css.perspective && css.perspective !== 'none') || /paint|layout|strict|content/.test(css.contain) || /transform|filter|perspective/.test(css.willChange)) {
      throw new Error('Родитель фонового слоя использует transform, filter или contain. Уберите их с общей обёртки видео.');
    }
  }
  const overlayParent = parent;
  const originalStyle = canvas.style.cssText, nextSibling = canvas.nextSibling, mediaStyle = media?.style.cssText, mediaNextSibling = media?.nextSibling;
  const restore = [leaseStyle(parent, 'isolation', 'isolate')];
  if (getComputedStyle(source).display === 'contents') restore.push(leaseStyle(source, 'display', 'block'));
  if (styles.get(parent)?.has('position') || getComputedStyle(parent).position === 'static' || !getComputedStyle(parent).position) restore.push(leaseStyle(parent, 'position', 'relative'));
  // Keep the component and editor mounted, but remove the original canvas slot from flow.
  for (const [key, value] of Object.entries({ position: 'absolute', top: '0px', left: '0px', width: '100%', 'pointer-events': 'none' })) restore.push(leaseStyle(source, key, value));
  const layer = document.createElement('div');
  layer.dataset.sceneVideoBackdrop = 'true'; layer.dataset.sceneBoundary = 'true'; layer.setAttribute('aria-hidden', 'true');
  layer.className = ['scene-video-backdrop', className.trim()].filter(Boolean).join(' ');
  Object.assign(layer.style, { position: 'fixed', zIndex: '-1', pointerEvents: 'none', overflow: 'hidden', visibility: 'hidden' });
  parent.appendChild(layer); layer.appendChild(canvas); if (media) layer.appendChild(media);
  Object.assign(canvas.style, { display: 'block', position: 'absolute', top: '0px', left: '0px', width: '100%', height: '100%', pointerEvents: 'none' });
  if (media) Object.assign(media.style, { display: 'block', position: 'absolute', top: '0px', left: '0px', width: '100%', height: '100%', pointerEvents: 'none' });
  let disposed = false, previousRegion = '';
  const region = () => {
    const rect = (scrollport ?? overlayParent).getBoundingClientRect();
    const top = scrollport ? rect.top + scrollport.clientTop : 0;
    const left = rect.left + (scrollport?.clientLeft ?? 0);
    return {
      left: Math.max(0, left), right: Math.min(window.innerWidth, left + (scrollport ? scrollport.clientWidth : rect.width)),
      top: Math.max(0, top, extendToTop ? top : blocks[0].getBoundingClientRect().top),
      bottom: Math.min((fixedViewportHeight ?? window.innerHeight), top + (scrollport ? scrollport.clientHeight : (fixedViewportHeight ?? window.innerHeight)), blocks.at(-1)!.getBoundingClientRect().bottom),
    };
  };
  // The original host remains owned by React even when the canvas moves to its backdrop.
  regions.set(host, region); regions.set(source, region);
  return {
    update(preview = false) {
      if (disposed) return;
      const rect = (scrollport ?? overlayParent).getBoundingClientRect();
      const viewportTop = scrollport ? rect.top + scrollport.clientTop : 0;
      const left = rect.left + (scrollport?.clientLeft ?? 0);
      const width = scrollport ? scrollport.clientWidth : rect.width;
      const height = scrollport ? scrollport.clientHeight : (fixedViewportHeight ?? window.innerHeight);
      const first = blocks[0].getBoundingClientRect(), last = blocks.at(-1)!.getBoundingClientRect();
      // Optional sticky travel; otherwise keep the image fixed and clip at the section edges.
      const top = preview || !stickyExit ? viewportTop : Math.min(extendToTop ? viewportTop : Math.max(viewportTop, first.top), last.bottom - height);
      const clipTop = Math.max(0, -top, viewportTop - top, preview || extendToTop ? 0 : first.top - top);
      const clipBottom = Math.max(0, top + height - (fixedViewportHeight ?? window.innerHeight), top - viewportTop, preview ? 0 : top + height - last.bottom);
      const clipLeft = Math.max(0, -left), clipRight = Math.max(0, left + width - window.innerWidth);
      const visible = height > clipTop + clipBottom && width > clipLeft + clipRight;
      Object.assign(layer.style, { top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px`, clipPath: `inset(${clipTop}px ${clipRight}px ${clipBottom}px ${clipLeft}px)`, visibility: visible ? 'visible' : 'hidden' });
      const previous = viewports.get(canvas);
      viewports.set(canvas, { width, height, visible });
      const nextRegion = JSON.stringify(region());
      if (!previous || previous.width !== width || previous.height !== height || previous.visible !== visible || previousRegion !== nextRegion) canvas.dispatchEvent(new Event(VIDEO_VIEWPORT_EVENT));
      previousRegion = nextRegion;
    },
    dispose() {
      if (disposed) return; disposed = true;
      if (regions.get(host) === region) regions.delete(host);
      if (regions.get(source) === region) regions.delete(source);
      if (nextSibling?.parentNode === host) host.insertBefore(canvas, nextSibling); else host.appendChild(canvas);
      canvas.style.cssText = originalStyle;
      if (media) { if (mediaNextSibling?.parentNode === host) host.insertBefore(media, mediaNextSibling); else host.appendChild(media); media.style.cssText = mediaStyle ?? ''; }
      layer.remove(); restore.reverse().forEach(release => release());
      viewports.delete(canvas); canvas.dispatchEvent(new Event(VIDEO_VIEWPORT_EVENT));
    },
  };
}
