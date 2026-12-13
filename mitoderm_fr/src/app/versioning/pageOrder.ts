import { useMemo, useState } from 'react';

export type PageOrder = { keys: readonly string[]; apply: (keys: string[]) => void };

/** API success updates React immediately; a new JSON module from HMR is authoritative. */
export function usePageOrder<T extends { key: string }>(blocks: readonly T[]): readonly [readonly T[], PageOrder] {
  const [saved, setSaved] = useState<{ source: readonly T[]; keys: readonly string[] } | null>(null);
  if (saved && saved.source !== blocks) setSaved(null);
  const ordered = useMemo(() => {
    if (!saved || saved.source !== blocks) return blocks;
    const byKey = new Map(blocks.map(block => [block.key, block]));
    return saved.keys.map(key => byKey.get(key)!);
  }, [blocks, saved]);
  const order = useMemo<PageOrder>(() => ({
    keys: ordered.map(block => block.key),
    apply(keys) {
      // The response may arrive after an authoritative HMR update.
      setSaved(current => {
        if (current && current.source !== blocks) return current;
        return { source: blocks, keys };
      });
    },
  }), [blocks, ordered]);
  return [ordered, order];
}
