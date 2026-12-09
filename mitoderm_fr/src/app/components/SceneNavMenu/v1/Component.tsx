import { useRef, type CSSProperties } from 'react';
import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import { useAnchorScrollSpy, type AnchorMenuItem } from './useAnchorScrollSpy';
import type { SceneNavEditorSlots } from '../v2/Component';
import { useSceneMetadata } from '../v2/sceneMetadata';
import './Component.css';
export type { AnchorMenuItem } from './useAnchorScrollSpy';

export interface Props {
  id?: string;
  pageIsReady?: boolean;
  items?: readonly AnchorMenuItem[];
  headerSelector?: string;
  sceneSelector?: string;
  __editor?: SceneNavEditorSlots;
}
const EMPTY_ITEMS: readonly AnchorMenuItem[] = [];
export function Component({ id, pageIsReady = true, items = EMPTY_ITEMS, headerSelector = '[data-scene-scroll-anchor="site-header"]', sceneSelector, __editor }: Props) {
  const { t } = useLang();
  const nav = useRef<HTMLElement>(null);
  const { active, headerHeight, menuHeight, bounds } = useAnchorScrollSpy(nav, items, headerSelector, Boolean(sceneSelector));
  const metadata = useSceneMetadata(items, sceneSelector);
  const busy = !pageIsReady || [...metadata.values()].some(state => state.status === 'pending');
  return <ComponentLayout><nav ref={nav} id={id} className="component-50ee606-anchor-menu" aria-busy={busy} aria-label={t('SceneNavMenu.navigation')} style={{ '--anchor-menu-top': `${headerHeight}px`, '--anchor-menu-height': `${menuHeight}px`, visibility: bounds && !bounds.visible ? 'hidden' : undefined, translate: bounds?.offset ? `0 ${bounds.offset}px` : undefined } as CSSProperties}>
    <div className="component-50ee606-anchor-menu__items">
      {items.map((anchor, index) => <div className="component-50ee606-anchor-menu__item" key={anchor.id}><button className="component-50ee606-anchor-menu__anchor" type="button" disabled={!pageIsReady || !metadata.get(anchor.id)?.ready} data-anchor-id={anchor.id} data-scene-key={anchor.id} aria-current={active === anchor.id ? 'location' : undefined}>
        <span className="component-50ee606-anchor-menu__number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><EditableText>{anchor.name}</EditableText>
      </button>{__editor?.itemActions.get(anchor.id)}</div>)}
      {__editor?.addAction}
    </div>
  </nav></ComponentLayout>;
}
