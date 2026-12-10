import { expect, it } from 'vitest';
import { compactToolbarWidth, componentToolbarLayout, createToolbarSizeCache, insetToolbarBounds, isRightEdgeColumns, packedToolbarHeight, pinnedColumnLayout, rightEdgeColumnLayout, shouldCompactSelector, snakeCells, toolbarItemWidth, toolbarLayout, toolbarContentWidths } from './toolbarLayout';

it('sums the controls, gaps and frame separately for full and compact selector widths', () => {
  const items = Array.from({ length: 13 }, (_, i) => ({ kind: i === 2 ? 'component' as const : 'other' as const, width: 32 }));
  expect(toolbarContentWidths(items, 895, 8, 10)).toEqual({ full: 602, compact: 522 });
  expect(toolbarContentWidths(items, 130, 8, 10)).toEqual({ full: 122, compact: 122 });
});

it('uses inset edges for toolbar wrapping while preserving room for the handle', () => {
  expect(insetToolbarBounds({ left: 0, top: 0, right: 400, bottom: 300 }, 32, 32, 16)).toEqual({ left: 16, top: 16, right: 384, bottom: 284, width: 368, height: 268 });
  expect(insetToolbarBounds({ left: 0, top: 0, right: 40, bottom: 40 }, 32, 32, 16)).toEqual({ left: 4, top: 4, right: 36, bottom: 36, width: 32, height: 32 });
});

it('alternates direction across rows and columns while keeping the first cell fixed', () => {
  expect(snakeCells(7, 3, 'row')).toEqual([[1,1],[1,2],[1,3],[2,3],[2,2],[2,1],[3,1]]);
  expect(snakeCells(7, 3, 'column')).toEqual([[1,1],[2,1],[3,1],[3,2],[2,2],[1,2],[1,3]]);
  expect(snakeCells(4, 3, 'row', true)).toEqual([[2,1],[2,2],[2,3],[1,3]]);
});

it('compacts the selector before wrapping and restores it when the full row fits', () => {
  const widths = [32, 128, 32, 32];
  expect(shouldCompactSelector(widths, 258, 8, 10)).toBe(false);
  expect(shouldCompactSelector(widths, 257, 8, 10)).toBe(true);
  expect(shouldCompactSelector(widths, 130, 8, 10)).toBe(true);
  expect(shouldCompactSelector([], 10, 8, 10)).toBe(false);
});

it('keeps the handle in the first grid cell while remaining controls move left as space shrinks', () => {
  const bounds = { left: 0, top: 0, right: 500, bottom: 300 };
  const items = [32, 32, 128, 32, 72, 32].map(width => ({ width, height: 32 }));
  expect(pinnedColumnLayout({ left: 463, right: 495, top: 20, bottom: 52 }, bounds, items, 8, 10)).toEqual({ width: 138, height: 242, rows: 6 });
  expect(pinnedColumnLayout({ left: 463, right: 495, top: 180, bottom: 212 }, bounds, items, 8, 10)).toEqual({ width: 218, height: 122, rows: 3 });
  expect(pinnedColumnLayout({ left: 463, right: 495, top: 220, bottom: 252 }, bounds, items, 8, 10)).toEqual({ width: 258, height: 82, rows: 2 });
  expect(pinnedColumnLayout({ left: 463, right: 495, top: 263, bottom: 295 }, bounds, items, 8, 10)).toEqual({ width: 378, height: 42, rows: 1 });
});

it('does not feed the panel’s own resized item dimensions back into its layout', () => {
  const cache = createToolbarSizeCache();
  const item = {};
  expect(cache.read(item, { width: 80, height: 32 })).toEqual({ width: 80, height: 32 });
  expect(cache.read(item, { width: 40, height: 20 })).toEqual({ width: 80, height: 32 });
  cache.reset();
  expect(cache.read(item, { width: 100, height: 32 })).toEqual({ width: 100, height: 32 });
});

it('calculates wrapped height from item sizes rather than the current panel height', () => {
  const items = Array.from({ length: 4 }, () => ({ width: 32, height: 32 }));
  expect(packedToolbarHeight(items, 100, 8, 10)).toBe(82);
  expect(packedToolbarHeight(items, 200, 8, 10)).toBe(42);
});

it('keeps column layout stable near the switching boundary', () => {
  expect(isRightEdgeColumns(47, false)).toBe(true);
  expect(isRightEdgeColumns(54, true)).toBe(true);
  expect(isRightEdgeColumns(54, false)).toBe(false);
  expect(isRightEdgeColumns(65, true)).toBe(false);
});

it('uses stable widths for selectors even when their current flex width changes', () => {
  expect(toolbarItemWidth('component', 80, 400)).toBe(112);
  expect(toolbarItemWidth('component', 128, 400)).toBe(112);
  expect(toolbarItemWidth('version', 40, 400)).toBe(32);
  expect(toolbarItemWidth('component', 80, 60)).toBe(60);
  expect(toolbarItemWidth('component', 128, 400, true)).toBe(32);
});

it('packs controls into columns to the left, becoming a row at the bottom', () => {
  const bounds = { left: 0, top: 0, right: 400, bottom: 300 };
  const items = Array.from({ length: 6 }, () => ({ width: 32, height: 32 }));
  expect(rightEdgeColumnLayout({ left: 363, right: 395, top: 180, bottom: 212 }, bounds, items, 8, 10)).toEqual({ width: 82, height: 125 });
  expect(rightEdgeColumnLayout({ left: 363, right: 395, top: 263, bottom: 295 }, bounds, items, 8, 10)).toEqual({ width: 242, height: 42 });
});

it('keeps a safety margin at the one-column boundary so rounding cannot create overflow', () => {
  const items = Array.from({ length: 3 }, () => ({ width: 32, height: 32 }));
  const bounds = { left: 0, top: 0, right: 400, bottom: 300 };
  // The content needs 122px including the panel frame; 123px is not enough with the safety margin.
  expect(rightEdgeColumnLayout({ left: 363, right: 395, top: 182, bottom: 214 }, bounds, items, 8, 10).width).toBe(82);
  expect(rightEdgeColumnLayout({ left: 363, right: 395, top: 181, bottom: 213 }, bounds, items, 8, 10).width).toBe(42);
});

it('opens upward when wrapped controls no longer fit below the handle', () => {
  const bounds = { left: 100, right: 400, top: 100, bottom: 300 };
  expect(componentToolbarLayout({ left: 350, right: 382, top: 250, bottom: 282 }, 150, bounds)).toEqual({ width: 55, maxHeight: 187, upwards: true });
  expect(componentToolbarLayout({ left: 105, right: 137, top: 105, bottom: 137 }, 150, bounds)).toEqual({ width: 300, maxHeight: 200, upwards: false });
  expect(componentToolbarLayout({ left: 300, right: 332, top: 263, bottom: 295 }, 122, bounds)).toEqual({ width: 105, maxHeight: 200, upwards: true });
  expect(componentToolbarLayout({ left: 300, right: 332, top: 263, bottom: 295 }, 42, bounds).upwards).toBe(false);
});

it('limits the panel even when the component is smaller than a toolbar control', () => {
  expect(componentToolbarLayout({ left: 10, right: 42, top: 10, bottom: 42 }, 100, { left: 10, right: 30, top: 10, bottom: 30 }, 'right'))
    .toEqual({ width: 20, maxHeight: 20, upwards: false });
});

it('fits the widest populated row instead of keeping empty space after wrapping', () => {
  expect(compactToolbarWidth([32, 32, 32, 90, 32], 150, 8, 10)).toBe(140);
  expect(compactToolbarWidth([32, 32, 32], 500, 8, 10)).toBe(122);
});

it('narrows the toolbar as its handle approaches the viewport edge', () => {
  expect(toolbarLayout({ left: 920, right: 952, top: 100, bottom: 132 }, 100, 1000, 800, 'left')).toEqual({ width: 72, upwards: false });
  expect(toolbarLayout({ left: 20, right: 52, top: 100, bottom: 132 }, 100, 1000, 800, 'right')).toEqual({ width: 48, upwards: false });
});

it('places wrapped rows above the handle when there is more room above than below', () => {
  expect(toolbarLayout({ left: 100, right: 132, top: 740, bottom: 772 }, 160, 1000, 800, 'left').upwards).toBe(true);
  expect(toolbarLayout({ left: 100, right: 132, top: 20, bottom: 52 }, 160, 1000, 800, 'left').upwards).toBe(false);
});
