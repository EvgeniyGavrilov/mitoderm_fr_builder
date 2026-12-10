// Returns the handle centre at the bottom of the visible component area.
export function getControlTop(top: number, height: number, viewportHeight: number, panelHeight: number): number | null {
  const visibleTop = Math.max(0, top);
  const visibleBottom = Math.min(viewportHeight, top + height);
  if (visibleBottom <= visibleTop) return null;
  const margin = Math.min(viewportHeight / 2, panelHeight / 2 + 12);
  const viewportCentre = visibleBottom - visibleTop < panelHeight * 2
    ? Math.max(margin, Math.min(viewportHeight - margin, (visibleTop + visibleBottom) / 2)) - top
    : visibleBottom - Math.min(panelHeight, height) * 1.5 - top;
  // Component bounds take priority when only a narrow slice remains on screen.
  const half = Math.min(panelHeight, height) / 2;
  return Math.max(half, Math.min(height - half, viewportCentre));
}
