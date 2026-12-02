import { useRef, type CSSProperties } from 'react';
import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import { useAnchorScrollSpy, type AnchorMenuItem } from './useAnchorScrollSpy';
import './Component.css';
export type { AnchorMenuItem } from './useAnchorScrollSpy';

export interface Props {
  id?: string;
  pageIsReady?: boolean;
  items?: readonly AnchorMenuItem[];
  headerSelector?: string;
}
const EMPTY_ITEMS: readonly AnchorMenuItem[] = [];
export function Component({ id, pageIsReady = true, items = EMPTY_ITEMS, headerSelector = '[data-scene-scroll-anchor="site-header"]' }: Props) {
  const { t } = useLang();
  const nav = useRef<HTMLElement>(null);
  const { active, headerHeight, menuHeight } = useAnchorScrollSpy(nav, items, headerSelector);
  return <ComponentLayout><nav ref={nav} id={id} className="scene-nav-menu-v2" aria-busy={!pageIsReady} aria-label={t('SceneNavMenu.navigation')} style={{ '--anchor-menu-top': `${headerHeight}px`, '--anchor-menu-height': `${menuHeight}px` } as CSSProperties}>
    <div className="scene-nav-menu-v2__items">
      {items.map((anchor, index) => <button type="button" disabled={!pageIsReady} key={anchor.id} data-anchor-id={anchor.id} data-scene-key={anchor.id} aria-current={active === anchor.id ? 'location' : undefined}>
        <span className="scene-nav-menu-v2__number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><EditableText>{anchor.name}</EditableText>
      </button>)}
    </div>
  </nav></ComponentLayout>;
}
