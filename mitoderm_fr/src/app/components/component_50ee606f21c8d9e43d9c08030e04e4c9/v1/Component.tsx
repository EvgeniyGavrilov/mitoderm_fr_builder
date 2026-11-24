import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export interface AnchorMenuItem {
  id: string;
  name: string;
  selector: string;
}
export interface Props {
  id?: string;
  items?: readonly AnchorMenuItem[];
  headerSelector?: string;
}
const EMPTY_ITEMS: readonly AnchorMenuItem[] = [];
const EDITOR_SELECTOR = '[data-editor-tools], .scene-editor, .version-control-overlay, [data-component-builder]';

// Page configuration can temporarily point to missing/ambiguous sections during editing.
function uniqueTarget(selector: string): Element | undefined {
  try {
    const matches = [...document.querySelectorAll(selector)].filter(element => !element.closest(EDITOR_SELECTOR));
    return matches.length === 1 ? matches[0] : undefined;
  } catch { return undefined; }
}

export function Component({ id, items = EMPTY_ITEMS, headerSelector = '[data-scene-scroll-anchor="site-header"]' }: Props) {
  const { t } = useLang();
  const nav = useRef<HTMLElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0), [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const header = uniqueTarget(headerSelector);
      setHeaderHeight(Math.max(0, header?.getBoundingClientRect().bottom ?? 0));
      if (!nav.current || !document.elementsFromPoint) { setActive(null); return; }
      // Scrollspy uses the first content line below the sticky menu. Hit testing
      // respects clipping/transforms of video windows and unassigned sections.
      const y = Math.max(0, nav.current.getBoundingClientRect().bottom) + 1;
      const hit = document.elementsFromPoint(window.innerWidth / 2, y).find(element =>
        !nav.current!.contains(element) && !element.closest(EDITOR_SELECTOR) && !element.closest('[inert]'));
      let selected: string | null = null;
      if (hit) for (const anchor of items) {
        const section = uniqueTarget(anchor.selector);
        if (section?.contains(hit)) { selected = anchor.id; break; }
      }
      setActive(previous => previous === selected ? previous : selected);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure(); schedule();
    window.addEventListener('scroll', schedule, true); window.addEventListener('resize', schedule);
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    const header = uniqueTarget(headerSelector);
    if (header) resize?.observe(header); if (nav.current) resize?.observe(nav.current);
    const observer = new MutationObserver(records => {
      if (records.some(record => record.target instanceof Element && !nav.current?.contains(record.target) && !record.target.closest(EDITOR_SELECTOR))) schedule();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'inert', 'id'] });
    return () => { cancelAnimationFrame(frame); resize?.disconnect(); observer.disconnect(); window.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule); };
  }, [items, headerSelector]);
  return <ComponentLayout><nav ref={nav} id={id} className="component-50ee606-anchor-menu" aria-label={t('component_50ee606f21c8d9e43d9c08030e04e4c9.navigation')} style={{ '--anchor-menu-top': `${headerHeight}px` } as CSSProperties}>
    <div className="component-50ee606-anchor-menu__items">
      {items.map((anchor, index) => <button type="button" key={anchor.id} data-anchor-id={anchor.id} data-scene-key={anchor.id} aria-current={active === anchor.id ? 'location' : undefined}>
        <span className="component-50ee606-anchor-menu__number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><EditableText>{anchor.name}</EditableText>
      </button>)}
    </div>
  </nav></ComponentLayout>;
}
