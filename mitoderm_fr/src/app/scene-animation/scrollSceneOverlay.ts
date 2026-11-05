import type { ScrollViewport } from './scrollAnchors';

/** Move only the renderer-owned canvas; React's section and form keep their layout. */
export function createScrollSceneOverlay(canvas: HTMLCanvasElement, host: HTMLElement) {
  let overlay: HTMLDivElement | null = null, originalStyle = '';
  function update(viewport: ScrollViewport | null) {
    if (!viewport) {
      if (!overlay) return;
      host.appendChild(canvas); canvas.style.cssText = originalStyle;
      canvas.style.width = '100%'; canvas.style.height = '100%';
      overlay.remove(); overlay = null; return;
    }
    if (!overlay) {
      originalStyle = canvas.style.cssText;
      overlay = document.createElement('div'); overlay.dataset.sceneScrollOverlay = 'true'; overlay.setAttribute('aria-hidden', 'true');
      Object.assign(overlay.style, { position: 'fixed', overflow: 'hidden', pointerEvents: 'none', zIndex: '30' });
      document.body.appendChild(overlay); overlay.appendChild(canvas);
    }
    const rect = host.getBoundingClientRect();
    Object.assign(overlay.style, { top: `${viewport.top}px`, left: `${viewport.left}px`, width: `${viewport.width}px`, height: `${viewport.height}px` });
    Object.assign(canvas.style, { position: 'absolute', display: 'block', top: '0px', left: `${rect.left - viewport.left}px`, width: `${rect.width}px`, height: `${rect.height}px`, pointerEvents: 'none' });
  }
  return { update, dispose: () => update(null) };
}
