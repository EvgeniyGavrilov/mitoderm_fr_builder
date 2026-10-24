/** Missing historical versions fall back to the currently valid recommendation. */
export function placementSelection(fallback: string, available: readonly string[], saved?: string) {
  return saved && available.includes(saved) ? saved : fallback;
}
