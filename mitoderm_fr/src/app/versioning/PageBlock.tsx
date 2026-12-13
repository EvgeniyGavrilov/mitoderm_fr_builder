import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ComponentPlacement } from './ComponentPlacement';
import { useHiddenPageBlocksVisible } from './pageVisibility';
import './PageBlock.css';
import type { PageOrder } from './pageOrder';
type PageBlockState = {
  sourceFile: string; blockKey: string; hidden: boolean;
  order?: PageOrder;
  setHidden: (value: boolean) => void; setSelected: (value: boolean) => void; remove: () => void;
};
const PageBlockContext = createContext<PageBlockState | null>(null);

/** Page-owned visibility boundary; adds no DOM or component scroll zones. */
export function PageBlock({ sourceFile, blockKey, hidden = false, children, order }: {
  sourceFile: string; blockKey: string; hidden?: boolean; children: ReactNode; order?: PageOrder;
}) {
  const editor = import.meta.env.DEV && import.meta.env.MODE === 'versions';
  const revealed = useHiddenPageBlocksVisible();
  const [savedHidden, setHidden] = useState(hidden);
  const [selected, setSelected] = useState(false);
  const [removed, setRemoved] = useState(false);
  // HMR is authoritative; API success can update the visible state before it arrives.
  useEffect(() => { setHidden(hidden); }, [hidden]);
  const value = useMemo(() => ({ sourceFile, blockKey, hidden: savedHidden, order, setHidden, setSelected, remove: () => setRemoved(true) }), [sourceFile, blockKey, savedHidden, order]);
  if (removed || (savedHidden && !(editor && (revealed || selected)))) return null;
  return <PageBlockContext.Provider value={value}>{children}</PageBlockContext.Provider>;
}

export function usePageBlock(placement: Pick<ComponentPlacement, 'sourceFile' | 'blockKey'> | null) {
  const page = useContext(PageBlockContext);
  return page && placement?.sourceFile === page.sourceFile && placement.blockKey === page.blockKey ? page : null;
}
