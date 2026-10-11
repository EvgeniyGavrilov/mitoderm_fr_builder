// Returns a centre relative to the component; the panel follows its visible area.
export function getControlTop(top: number, height: number, viewportHeight: number, panelHeight: number): number | null {
  const visibleTop = Math.max(0, top);
  const visibleBottom = Math.min(viewportHeight, top + height);
  if (visibleBottom <= visibleTop) return null;
  const margin = Math.min(viewportHeight / 2, panelHeight / 2 + 12);
  const centre = (visibleTop + visibleBottom) / 2;
  const viewportCentre = Math.max(margin, Math.min(viewportHeight - margin, centre)) - top;
  // Component bounds take priority when only a narrow slice remains on screen.
  const half = Math.min(panelHeight, height) / 2;
  return Math.max(half, Math.min(height - half, viewportCentre));
}
