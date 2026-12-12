import { cloneElement, useId, useLayoutEffect, useRef, type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Keep action forms outside the toolbar's measured and clipped layout. */
export function VersionToolsPopover({ open, onOpenChange, busy = false, label, trigger, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; busy?: boolean;
  label: string; trigger: ReactElement<ComponentPropsWithRef<'button'>>; children: ReactNode;
}) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const latest = useRef({ busy, onOpenChange });
  latest.current = { busy, onOpenChange };
  useLayoutEffect(() => {
    if (!open || !content.current || !anchor.current) return;
    const panel = content.current, button = anchor.current;
    let frame = 0;
    const position = () => {
      const rect = button.getBoundingClientRect();
      const width = panel.offsetWidth, height = panel.offsetHeight;
      const start = getComputedStyle(button).direction === 'rtl' ? rect.right - width : rect.left;
      panel.style.left = `${Math.max(8, Math.min(start, window.innerWidth - width - 8))}px`;
      panel.style.top = `${rect.bottom + 8 + height <= window.innerHeight - 8 ? rect.bottom + 8 : Math.max(8, rect.top - height - 8)}px`;
      frame = requestAnimationFrame(position);
    };
    position();
    (panel.querySelector<HTMLElement>('[data-popover-autofocus]') ?? panel).focus();
    const outside = (event: Event) => {
      if (!latest.current.busy && event.target instanceof Node && !panel.contains(event.target) && !button.contains(event.target)) latest.current.onOpenChange(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault(); event.stopPropagation();
      if (!latest.current.busy) latest.current.onOpenChange(false);
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape, true);
      if (panel.contains(document.activeElement) || document.activeElement === document.body) button.focus();
    };
  }, [open]);
  return <>
    {cloneElement(trigger, { ref: anchor, 'aria-haspopup': 'dialog', 'aria-expanded': open, 'aria-controls': open ? id : undefined,
      onClick: () => { if (!busy) onOpenChange(!open); } })}
    {open && createPortal(<div ref={content} id={id} role="dialog" aria-label={label} tabIndex={-1}
      className="version-tools-popover" data-editor-tools style={{ position: 'fixed' }}
      onKeyDown={event => event.stopPropagation()}>{children}</div>, document.body)}
  </>;
}
