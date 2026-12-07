import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { videoBackdropRegion, VIDEO_VIEWPORT_EVENT } from './video/backdrop';

/** One launcher per mounted scene, constrained to that scene's visible content. */
export function SceneLauncher({ host, sceneId, children }: { host: HTMLElement; sceneId?: string; children: ReactNode }) {
  const launcher = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number; visible: boolean }>({ left: 0, top: 0, visible: false });
  useLayoutEffect(() => {
    let frame = 0;
    const owner = host.parentElement ?? host;
    const measure = () => {
      frame = 0;
      if (!launcher.current) return;
      const rect = videoBackdropRegion(host) ?? owner.getBoundingClientRect();
      const left = Math.max(0, rect.left), top = Math.max(0, rect.top);
      const right = Math.min(window.innerWidth, rect.right), bottom = Math.min(window.innerHeight, rect.bottom);
      const size = launcher.current.getBoundingClientRect(), gap = 12;
      const visible = host.isConnected && right - left >= size.width + gap * 2 && bottom - top >= size.height + gap * 2 && !owner.closest('[hidden], [inert], [data-page-hidden-preview]');
      const next = { left: left + gap, top: bottom - size.height - gap, visible: Boolean(visible) };
      setPosition(old => old.left === next.left && old.top === next.top && old.visible === next.visible ? old : next);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule);
    resize?.observe(owner); if (launcher.current) resize?.observe(launcher.current);
    const mutation = new MutationObserver(schedule);
    mutation.observe(owner, { attributes: true, subtree: true, attributeFilter: ['style', 'class', 'hidden', 'inert', 'data-page-hidden-preview'] });
    window.addEventListener('scroll', schedule, true); window.addEventListener('resize', schedule);
    window.addEventListener(VIDEO_VIEWPORT_EVENT, schedule, true);
    measure();
    return () => { cancelAnimationFrame(frame); resize?.disconnect(); mutation.disconnect();
      window.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule);
      window.removeEventListener(VIDEO_VIEWPORT_EVENT, schedule, true);
    };
  }, [host]);
  return createPortal(<div ref={launcher} className="scene-editor scene-editor__launcher-inline" data-editor-tools data-scene-launcher={sceneId}
    role="group" aria-label={`Управление сценой${sceneId ? ` ${sceneId}` : ''}`} dir="ltr"
    style={{ left: position.left, top: position.top, visibility: position.visible ? undefined : 'hidden' }}>{children}</div>, document.body);
}
