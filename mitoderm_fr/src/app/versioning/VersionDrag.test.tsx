import { createEvent, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import configuredVersions from "./component-versions.json";
import { applyVersionConfig } from "./versions";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { VersionControl } from "./VersionControl";

beforeEach(() => {
  applyVersionConfig({ ...configuredVersions, Footer: "v4" });
  vi.stubGlobal("PointerEvent", class extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
    }
  });
});

it('recalculates the initial compact mode when the anchor is centered without dragging', async () => {
  const geometry = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const anchor = this.closest<HTMLElement>('.version-tools-anchor');
    const left = this.classList.contains('version-control-overlay') ? 0 : Number.parseFloat(anchor?.style.left ?? '0');
    const width = this.classList.contains('version-control-overlay') ? 1000 : 32;
    const height = this.classList.contains('version-control-overlay') ? 600 : 32;
    return { left, top: 100, right: left + width, bottom: 100 + height, width, height, x: left, y: 100, toJSON() {} };
  });
  try {
    const view = renderWithLanguage(<div className="version-control-overlay"><div className="version-tools-anchor" style={{ left: 920 }}><VersionControl componentId="Footer" versions={["v1", "v2", "v3", "v4"]} /></div></div>);
    const row = view.container.querySelector<HTMLElement>('.version-tools-row')!;
    expect(row.dataset.compactSelector).toBe('true');
    row.closest<HTMLElement>('.version-tools-anchor')!.style.left = '200px';
    await waitFor(() => expect(row.dataset.compactSelector).toBeUndefined());
  } finally { geometry.mockRestore(); }
});

function setup() {
  const close = vi.fn();
  const view = renderWithLanguage(<VersionControl componentId="Footer" versions={["v1", "v2", "v3", "v4"]} onClose={close} />);
  const row = screen.getByRole("combobox").closest(".version-tools-row") as HTMLElement;
  vi.spyOn(row, "getBoundingClientRect").mockReturnValue({ left: 100, top: 100, width: 300, height: 60, right: 400, bottom: 160, x: 100, y: 100, toJSON() {} });
  const handle = screen.getByRole("button", { name: "Move panel" });
  handle.setPointerCapture = vi.fn();
  handle.hasPointerCapture = vi.fn(() => true);
  handle.releasePointerCapture = vi.fn();
  return { row, handle, close, view };
}

it("moves the panel only from its visible handle, keeps labels clickable, ignores other pointers and stops on release", () => {
  const { row, handle } = setup();
  fireEvent.pointerDown(row.querySelector("label")!, { button: 0, pointerId: 1, clientX: 150, clientY: 120 });
  fireEvent.pointerDown(row, { button: 0, pointerId: 1, clientX: 150, clientY: 120 });
  fireEvent.pointerMove(row, { pointerId: 1, clientX: 250, clientY: 220 });
  expect(row.style.transform).toBe("translate(0px, 0px)");
  expect(handle.setPointerCapture).not.toHaveBeenCalled();
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 150, clientY: 120 });
  expect(handle.setPointerCapture).toHaveBeenCalledWith(1);
  fireEvent.pointerMove(handle, { pointerId: 2, clientX: 300, clientY: 200 });
  expect(row.style.transform).toBe("translate(0px, 0px)");
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 200, clientY: 150 });
  expect(row.style.transform).toBe("translate(50px, 30px)");
  fireEvent.pointerUp(handle, { pointerId: 1 });
  expect(handle.releasePointerCapture).toHaveBeenCalledWith(1);
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 400, clientY: 400 });
  expect(row.style.transform).toBe("translate(50px, 30px)");
});

it.each(["pointerCancel", "lostPointerCapture"] as const)(
  "keeps the panel in the viewport and stops on %s",
  (event) => {
    const { row, handle } = setup();
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 150, clientY: 120 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: -1000, clientY: -1000 });
    expect(row.style.transform).toBe("translate(-100px, -100px)");

    fireEvent[event](handle, { pointerId: 1 });

    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 200, clientY: 200 });
    expect(row.style.transform).toBe("translate(-100px, -100px)");
  }
);

it("preserves select and close-icon interaction without starting a drag", async () => {
  const { row, handle, close, view } = setup();
  const select = screen.getByRole("combobox");
  const icon = screen.getByRole("button", { name: "Close version selection: Footer" }).querySelector("svg")!;
  for (const target of [select, icon]) {
    const down = createEvent.pointerDown(target, { button: 0, pointerId: 1, bubbles: true, cancelable: true });
    fireEvent(target, down);
    expect(down.defaultPrevented).toBe(false);
  }
  expect(handle.setPointerCapture).not.toHaveBeenCalled();
  await view.user.selectOptions(select, "v3");
  expect(select).toHaveValue("v3");
  fireEvent.click(icon);
  expect(close).toHaveBeenCalledOnce();
});

it("clears focus only when leaving the panel and preserves the selected version", async () => {
  const { row, view } = setup();
  const select = screen.getByRole("combobox");
  await view.user.selectOptions(select, "v3");
  select.focus();
  fireEvent.pointerOut(select, { relatedTarget: row.querySelector("label") });
  expect(select).toHaveFocus();
  fireEvent.pointerLeave(row);
  expect(select).not.toHaveFocus();
  expect(select).toHaveValue("v3");
});

it('keeps keyboard focus on the drag handle when movement leaves the pointer behind', () => {
  const { row, handle } = setup();
  handle.focus();
  fireEvent.keyDown(handle, { key: 'ArrowRight', shiftKey: true });
  expect(row.style.transform).toBe('translate(50px, 0px)');
  fireEvent.pointerLeave(row);
  expect(handle).toHaveFocus();
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight', shiftKey: true });
  expect(row.style.transform).toBe('translate(100px, 0px)');
});

it("clamps dragging to the component overlay rather than the viewport", () => {
  const { row, handle } = setup();
  const overlay = document.createElement("div");
  overlay.className = "version-control-overlay";
  row.parentElement!.insertBefore(overlay, row);
  overlay.appendChild(row);
  vi.spyOn(overlay, "getBoundingClientRect").mockReturnValue({
    left: 80, top: 80, right: 500, bottom: 300, width: 420, height: 220, x: 80, y: 80, toJSON() {},
  });
  vi.spyOn(handle, "getBoundingClientRect").mockReturnValue({ left: 100, top: 100, width: 300, height: 60, right: 400, bottom: 160, x: 100, y: 100, toJSON() {} });
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 150, clientY: 120 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: -1000, clientY: -1000 });
  expect(row.style.transform).toBe("translate(-4px, -4px)");
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 2000, clientY: 2000 });
  expect(row.style.transform).toBe("translate(84px, 124px)");
});

it("collapses the toolbar while keeping the drag handle and restores its controls", () => {
  const { handle } = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Collapse panel' }));
  expect(screen.getByRole('button', { name: 'Move panel' })).toBe(handle);
  expect(screen.queryByRole('combobox')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Expand panel' }));
  expect(screen.getByRole('combobox')).toBeInTheDocument();
});

it('shows help only over the question mark and allows turning it off and back on', () => {
  const { handle } = setup();
  vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 100, right: 140, bottom: 132, width: 40, height: 32, x: 100, y: 100, toJSON() {} });
  const nearBadge = createEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 130, clientY: 105, bubbles: true, cancelable: true });
  fireEvent(handle, nearBadge);
  expect(handle.setPointerCapture).toHaveBeenCalledWith(1);
  fireEvent.pointerUp(handle, { pointerId: 1 });
  vi.mocked(handle.setPointerCapture).mockClear();
  fireEvent.pointerMove(handle, { clientX: 110, clientY: 120 });
  expect(screen.queryByRole('tooltip')).toBeNull();
  fireEvent.pointerMove(handle, { clientX: 138, clientY: 101 });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Drag this handle');
  expect(handle.setPointerCapture).not.toHaveBeenCalled();
  fireEvent.pointerMove(handle, { clientX: 110, clientY: 120 });
  expect(screen.queryByRole('tooltip')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Disable tooltips' }));
  fireEvent.pointerMove(handle, { clientX: 138, clientY: 101 });
  expect(screen.queryByRole('tooltip')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Enable tooltips' }));
  fireEvent.pointerMove(handle, { clientX: 138, clientY: 101 });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Drag this handle');
  const toggle = screen.getByRole('button', { name: 'Disable tooltips' });
  vi.spyOn(toggle, 'getBoundingClientRect').mockReturnValue({ left: 200, top: 100, right: 232, bottom: 132, width: 32, height: 32, x: 200, y: 100, toJSON() {} });
  fireEvent.pointerMove(toggle, { clientX: 230, clientY: 102 });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Hide the question marks');
  fireEvent.keyDown(handle, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).toBeNull();
});

it("lets the handle reach the inset edge so a wide panel can reflow", () => {
  const { row, handle } = setup();
  const overlay = document.createElement('div');
  overlay.className = 'version-control-overlay';
  row.parentElement!.insertBefore(overlay, row);
  overlay.appendChild(row);
  vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 100, right: 200, bottom: 160, width: 100, height: 60, x: 100, y: 100, toJSON() {} });
  vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue({ left: 110, top: 110, right: 140, bottom: 140, width: 30, height: 30, x: 110, y: 110, toJSON() {} });
  vi.mocked(row.getBoundingClientRect).mockReturnValue({ left: 110, top: 110, right: 190, bottom: 150, width: 80, height: 40, x: 110, y: 110, toJSON() {} });
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 120, clientY: 120 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 1000, clientY: 1000 });
  expect(row.style.transform).toBe('translate(44px, 5px)');
});

it('uses the fixed-handle grid beside the right edge', () => {
  const { row, handle } = setup();
  const overlay = document.createElement('div'); overlay.className = 'version-control-overlay';
  const anchor = document.createElement('div'); anchor.className = 'version-tools-anchor'; anchor.dataset.side = 'left';
  row.parentElement!.insertBefore(overlay, row); overlay.appendChild(anchor); anchor.appendChild(row);
  vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 1024, bottom: 768, width: 1024, height: 768, x: 0, y: 0, toJSON() {} });
  vi.mocked(row.getBoundingClientRect).mockReturnValue({ left: 950, top: 700, right: 1020, bottom: 860, width: 70, height: 160, x: 950, y: 700, toJSON() {} });
  vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue({ left: 950, top: 700, right: 982, bottom: 732, width: 32, height: 32, x: 950, y: 700, toJSON() {} });
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(row).toHaveAttribute('data-grow-columns', 'true');
});

it('marks the right edge for a compact selector even when a tall control prevents grid mode', () => {
  const { row, handle } = setup();
  const overlay = document.createElement('div'); overlay.className = 'version-control-overlay';
  const anchor = document.createElement('div'); anchor.className = 'version-tools-anchor';
  row.parentElement!.insertBefore(overlay, row); overlay.appendChild(anchor); anchor.appendChild(row);
  vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 1024, bottom: 768, width: 1024, height: 768, x: 0, y: 0, toJSON() {} });
  vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue({ left: 950, top: 100, right: 982, bottom: 140, width: 32, height: 40, x: 950, y: 100, toJSON() {} });
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(row).toHaveAttribute('data-near-right', 'true');
  expect(row).not.toHaveAttribute('data-grow-columns');
  expect(row).not.toHaveAttribute('data-grow-up');
});
