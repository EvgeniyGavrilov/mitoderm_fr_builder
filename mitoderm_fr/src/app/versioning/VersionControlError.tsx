import { useLayoutEffect, useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';

/** Keep the error outside the measured and clipped toolbar. */
export function VersionControlError({ anchor, children, id }: { anchor: RefObject<HTMLElement | null>; children: string; id?: string }) {
  const message = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let frame = 0;
    const update = () => {
      const target = anchor.current, element = message.current;
      if (target && element) {
        const rect = target.getBoundingClientRect();
        const width = element.offsetWidth, height = element.offsetHeight;
        const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
        const below = rect.bottom + 8;
        const top = below + height <= window.innerHeight - 8 ? below : Math.max(8, rect.top - height - 8);
        element.style.left = `${left + window.scrollX}px`;
        element.style.top = `${top + window.scrollY}px`;
      }
      frame = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [anchor]);
  return createPortal(<span ref={message} id={id} role="alert" className="version-tools-error" style={{ position: 'absolute' }}>{children}</span>, document.body);
}
