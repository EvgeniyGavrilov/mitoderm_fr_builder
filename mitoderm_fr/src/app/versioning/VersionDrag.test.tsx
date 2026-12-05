import { createEvent, fireEvent, screen } from "@testing-library/react";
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

it("clamps dragging to the component overlay rather than the viewport", () => {
  const { row, handle } = setup();
  const overlay = document.createElement("div");
  overlay.className = "version-control-overlay";
  row.parentElement!.insertBefore(overlay, row);
  overlay.appendChild(row);
  vi.spyOn(overlay, "getBoundingClientRect").mockReturnValue({
    left: 80, top: 80, right: 500, bottom: 300, width: 420, height: 220, x: 80, y: 80, toJSON() {},
  });
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 150, clientY: 120 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: -1000, clientY: -1000 });
  expect(row.style.transform).toBe("translate(-20px, -20px)");
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 2000, clientY: 2000 });
  expect(row.style.transform).toBe("translate(100px, 140px)");
});
