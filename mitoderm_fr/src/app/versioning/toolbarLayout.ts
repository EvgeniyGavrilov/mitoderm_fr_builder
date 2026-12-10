type Rect = { left: number; right: number; top: number; bottom: number };
type ItemSize = { width: number; height: number };

/** Inner bounds shared by wrapping and handle movement. */
export function insetToolbarBounds(bounds: Rect, handleWidth: number, handleHeight: number, inset: number) {
  const x = Math.min(inset, Math.max(0, (bounds.right - bounds.left - handleWidth) / 2));
  const y = Math.min(inset, Math.max(0, (bounds.bottom - bounds.top - handleHeight) / 2));
  const left = bounds.left + x, right = bounds.right - x, top = bounds.top + y, bottom = bounds.bottom - y;
  return { left, right, top, bottom, width: right - left, height: bottom - top };
}

/** Return one-based CSS grid positions in DOM order, alternating each line. */
export function snakeCells(count: number, lineSize: number, flow: 'row' | 'column', upwards = false): Array<[number, number]> {
  const size = Math.max(1, lineSize);
  const lines = Math.ceil(count / size);
  return Array.from({ length: count }, (_, index) => {
    const line = Math.floor(index / size), offset = index % size;
    const position = line % 2 ? size - offset : offset + 1;
    return flow === 'row' ? [upwards ? lines - line : line + 1, position] : [position, line + 1];
  });
}

/** Grid rows are anchored to the handle; additional columns grow left. */
export function pinnedColumnLayout(handle: Rect, bounds: Rect, items: ItemSize[], gap: number, padding: number) {
  const cell = 32;
  const availableHeight = Math.max(1, Math.min(bounds.bottom - bounds.top, bounds.bottom - handle.top + 5));
  const rows = Math.max(1, Math.min(items.length, Math.floor((availableHeight - padding + gap) / (cell + gap))));
  const columns: number[] = [];
  for (let i = 0; i < items.length; i += rows) columns.push(Math.max(...items.slice(i, i + rows).map(item => item.width)));
  const naturalWidth = columns.reduce((sum, width) => sum + width, 0) + Math.max(0, columns.length - 1) * gap + padding;
  return {
    width: Math.max(1, Math.min(bounds.right - bounds.left, handle.right - bounds.left + 5, Math.ceil(naturalWidth))),
    height: Math.max(1, Math.min(availableHeight, rows * cell + Math.max(0, rows - 1) * gap + padding)),
    rows,
  };
}

/** Reuse natural item dimensions until the toolbar contents change. */
export function createToolbarSizeCache() {
  let sizes = new WeakMap<object, ItemSize>();
  return {
    read(element: object, measured: ItemSize) {
      const previous = sizes.get(element);
      if (previous) return previous;
      sizes.set(element, measured);
      return measured;
    },
    reset() { sizes = new WeakMap(); },
  };
}

export function packedToolbarHeight(items: ItemSize[], available: number, gap: number, padding: number) {
  const limit = Math.max(0, available - padding);
  let current = 0, rowHeight = 0, total = 0, rows = 0;
  for (const item of items) {
    const width = Math.min(item.width, limit);
    if (current && current + gap + width > limit) {
      total += rowHeight; rows++; current = 0; rowHeight = 0;
    }
    current += (current ? gap : 0) + width;
    rowHeight = Math.max(rowHeight, item.height);
  }
  if (current) { total += rowHeight; rows++; }
  return Math.ceil(total + Math.max(0, rows - 1) * gap + padding);
}

export function isRightEdgeColumns(distance: number, active: boolean) {
  return distance <= (active ? 64 : 48);
}

/** Use preferred sizes to decide before layout, avoiding resize feedback. */
export function shouldCompactSelector(widths: number[], available: number, gap: number, padding: number) {
  return widths.reduce((sum, width) => sum + width, 0) + Math.max(0, widths.length - 1) * gap + padding > available;
}

/** Select controls have stable preferred widths independent of their current flex layout. */
export function toolbarItemWidth(kind: 'component' | 'version' | 'other', measured: number, maxWidth: number, grid = false) {
  return Math.min(kind === 'component' ? (grid ? 32 : 112) : kind === 'version' ? 32 : measured, maxWidth);
}

/** Pack the toolbar downward, adding columns to the left as space runs out. */
export function rightEdgeColumnLayout(handle: Rect, bounds: Rect, items: Array<{ width: number; height: number }>, gap: number, padding: number) {
  // Leave room for subpixel rounding and borders before deciding that a column fits.
  const safety = 2;
  const height = Math.max(1, Math.min(bounds.bottom - bounds.top, bounds.bottom - handle.top + 5,
    Math.ceil(items.reduce((sum, item) => sum + item.height, 0) + Math.max(0, items.length - 1) * gap + padding + safety)));
  const limit = Math.max(0, height - padding - safety);
  const columns: number[] = [];
  let used = 0, widest = 0;
  for (const item of items) {
    const size = Math.min(item.height, limit);
    if (used && used + gap + size > limit) { columns.push(widest); used = 0; widest = 0; }
    used += (used ? gap : 0) + size;
    widest = Math.max(widest, item.width);
  }
  if (items.length) columns.push(widest);
  const width = columns.reduce((sum, column) => sum + column, 0) + Math.max(0, columns.length - 1) * gap + padding;
  return { width: Math.max(1, Math.min(bounds.right - bounds.left, handle.right - bounds.left + 5, Math.ceil(width))), height };
}

/** Width of the widest row after flex items wrap within the available space. */
export function compactToolbarWidth(items: number[], available: number, gap: number, padding: number): number {
  const limit = Math.max(0, available - padding);
  let current = 0, widest = 0;
  for (const item of items) {
    const width = Math.min(item, limit);
    if (current && current + gap + width > limit) { widest = Math.max(widest, current); current = 0; }
    current += (current ? gap : 0) + width;
  }
  return Math.min(available, Math.ceil(Math.max(widest, current) + padding));
}

/** Widths of the populated rows for both selector sizes, constrained by available space. */
export function toolbarContentWidths(items: Array<{ kind: 'component' | 'version' | 'other'; width: number }>, available: number, gap: number, padding: number) {
  return {
    full: compactToolbarWidth(items.map(item => toolbarItemWidth(item.kind, item.width, available)), available, gap, padding),
    compact: compactToolbarWidth(items.map(item => toolbarItemWidth(item.kind, item.width, available, true)), available, gap, padding),
  };
}

/** Limit the panel to the component while retaining room to wrap around its handle. */
export function componentToolbarLayout(handle: Rect, panelHeight: number, bounds: Rect, side: 'left' | 'right' = 'left') {
  const frame = 5;
  const width = side === 'right' ? handle.right - bounds.left + frame : bounds.right - handle.left + frame;
  const below = bounds.bottom - handle.top + frame;
  const above = handle.bottom - bounds.top + frame;
  const upwards = panelHeight > below && Math.min(bounds.bottom - bounds.top, above) > Math.min(bounds.bottom - bounds.top, below);
  return {
    width: Math.max(1, Math.min(bounds.right - bounds.left, width)),
    maxHeight: Math.max(1, Math.min(bounds.bottom - bounds.top, upwards ? above : below)),
    upwards,
  };
}

/** Space available to a toolbar growing from its fixed drag handle. */
export function toolbarLayout(handle: Rect, panelHeight: number, viewportWidth: number, viewportHeight: number, side: 'left' | 'right') {
  const inset = 8;
  const width = side === 'right' ? handle.right - inset : viewportWidth - handle.left - inset;
  const below = viewportHeight - handle.top - inset;
  const above = handle.bottom - inset;
  return {
    width: Math.max(48, Math.min(viewportWidth - inset * 2, width)),
    upwards: panelHeight > below && above > below,
  };
}
