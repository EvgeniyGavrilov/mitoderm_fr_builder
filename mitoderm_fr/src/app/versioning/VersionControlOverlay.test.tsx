// Здесь проверяем механику редактора; реальный вход проверяется в auth/LoginOverlay.test.tsx.
vi.mock("../auth/access", () => ({ requestEditAccess: (allow: () => void) => allow() }));
import { StrictMode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { VersionControlOverlay } from "./VersionControlOverlay";
import { ComponentScrollZones } from '@app/component-layout/ComponentLayout';
import { readFileSync } from "node:fs";
const styles = readFileSync("src/styles/editing.css", "utf8");

// jsdom has no layout; use a visible component rectangle for interaction tests.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 100, left: 0, top: 100, right: 800, bottom: 400, width: 800, height: 300, toJSON() {},
  });
});

afterEach(() => vi.restoreAllMocks());

it('shows the hovered component name beside the pointer only while Control is held', () => {
  render(<VersionControlOverlay version="ExotechGel4/v1" control={<div />}><section>Component content</section></VersionControlOverlay>);
  const target = screen.getByText('Component content');
  const move = (x: number, y: number, ctrlKey: boolean) => {
    const event = new Event('pointermove', { bubbles: true });
    Object.assign(event, { clientX: x, clientY: y, ctrlKey });
    fireEvent(target, event);
  };
  move(40, 70, true);
  const label = screen.getByText('ExotechGel4');
  expect(label).toHaveStyle({ left: '40px', top: '70px', pointerEvents: 'none' });
  move(120, 160, true);
  expect(label).toHaveStyle({ left: '120px', top: '160px' });
  move(120, 160, false);
  expect(screen.queryByText('ExotechGel4')).toBeNull();
});

it('retains the hover target when an input loses focus inside the page', () => {
  render(<><input aria-label="Other field" /><VersionControlOverlay control={<select aria-label="Version" />}><section>Hover target</section></VersionControlOverlay></>);
  fireEvent.pointerMove(screen.getByText('Hover target'), { ctrlKey: true });
  fireEvent.blur(screen.getByRole('textbox'));
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  expect(screen.getByRole('combobox')).toBeInTheDocument();
});

it('rechecks the pointer after a component root is replaced without mouse movement', () => {
  const view = render(<VersionControlOverlay control={<select aria-label="Version" />}><section>Old root</section></VersionControlOverlay>);
  const original = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
  const hit = vi.fn(() => screen.getByText('New root'));
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit });
  try {
    const movement = new Event('pointermove', { bubbles: true });
    Object.assign(movement, { ctrlKey: true, clientX: 20, clientY: 30 });
    fireEvent(screen.getByText('Old root'), movement);
    view.rerender(<VersionControlOverlay control={<select aria-label="Version" />}><article>New root</article></VersionControlOverlay>);
    expect(document.querySelector('.version-control-highlight')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
    expect(hit).toHaveBeenCalled(); expect(screen.getByRole('combobox')).toBeInTheDocument();
  } finally {
    if (original) Object.defineProperty(document, 'elementFromPoint', original); else Reflect.deleteProperty(document, 'elementFromPoint');
  }
});

it('measures content through neutral zones instead of their empty display-contents boxes', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const height = this.tagName === 'SECTION' ? 300 : 0;
    return { left: 10, top: 20, width: 600, height, right: 610, bottom: 20 + height } as DOMRect;
  });
  render(<VersionControlOverlay control={<select aria-label="Version" />}><ComponentScrollZones><section>Content</section></ComponentScrollZones></VersionControlOverlay>);
  fireEvent.pointerMove(screen.getByText('Content'), { ctrlKey: true });
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  expect(screen.getByRole('combobox').closest('.version-control-overlay')).toHaveStyle({ height: '300px', top: '20px' });
});

it("anchors an out-of-flow control to the combined component bounds without wrapping grid items", () => {
  let callback: FrameRequestCallback = () => {};
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((next) => { callback = next; return 42; });
  const cancel = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  let top = 100;
  let panelWidth = 600;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function () {
    if (this.classList.contains('version-tools-row')) return { left: 20, top, right: 20 + panelWidth, bottom: top + 32, width: panelWidth, height: 32, x: 20, y: top, toJSON() {} };
    const y = this.dataset.part === "second" ? top + 200 : top;
    return { left: 20, top: y, right: 620, bottom: y + 200, width: 600, height: 200, x: 20, y, toJSON() {} };
  });
  const style = document.createElement("style");
  style.textContent = styles;
  document.head.appendChild(style);
  const view = render(<StrictMode><div data-testid="grid" style={{ display: "grid" }}>
    <VersionControlOverlay control={<div className="version-tools-row"><select aria-label="Version"><option>v1</option></select></div>}>
      <section data-part="first">First root</section><section data-part="second">Second root</section>
    </VersionControlOverlay>
  </div></StrictMode>);
  try {
    const grid = screen.getByTestId("grid");
    expect(screen.getByText("First root").parentElement).toBe(grid);
    expect(screen.getByText("Second root").parentElement).toBe(grid);
    fireEvent.pointerMove(screen.getByText("First root"), { ctrlKey: true });
    fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
    const control = screen.getByRole("combobox").parentElement!;
    const overlay = control.closest(".version-control-overlay")!;
    expect(grid.contains(control)).toBe(false);
    expect(overlay.parentElement).toBe(document.body);
    expect(overlay).toHaveStyle({ left: "20px", top: "100px", width: "600px", height: "400px" });
    expect(getComputedStyle(overlay).position).toBe("fixed");
    expect(getComputedStyle(overlay).pointerEvents).toBe("none");
    expect(getComputedStyle(control).pointerEvents).toBe("auto");
    expect(getComputedStyle(control).opacity).toBe("0.45");
    act(() => callback(1));
    act(() => callback(2));
    top = -50;
    act(() => callback(16));
    expect(overlay).toHaveStyle({ top: "-50px" });
    expect(control.parentElement).toHaveStyle({ left: "0px", top: "400px" });
    for (const width of [200, 80, 360, 80, 600]) {
      panelWidth = width;
      act(() => callback(32));
      expect(control.parentElement).toHaveStyle({ left: "0px" });
    }
    view.unmount();
    expect(overlay).not.toBeInTheDocument();
    expect(cancel).toHaveBeenCalledWith(42);
  } finally { style.remove(); }
});

it("does not leave a floating control when the component renders nothing", () => {
  let callback: FrameRequestCallback = () => {};
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((next) => { callback = next; return 42; });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  const view = render(<VersionControlOverlay control={<select aria-label="Version" />}><section>Visible</section></VersionControlOverlay>);
  fireEvent.pointerMove(screen.getByText("Visible"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  expect(screen.getByRole("combobox")).toBeInTheDocument();
  view.rerender(<VersionControlOverlay control={<select aria-label="Version" />}>{null}</VersionControlOverlay>);
  // The next frame measures the new implementation, including an empty render.
  act(() => callback(16));
  expect(screen.queryByRole("combobox")).toBeNull();
});

it("previews on Ctrl hover, pins on Ctrl+E and clears only through close", () => {
  render(<VersionControlOverlay control={(close) => <div className="version-tools-row"><select aria-label="Version" /><button onClick={close}>Close</button></div>}><section>Target</section></VersionControlOverlay>);
  const target = screen.getByText("Target");
  expect(screen.queryByRole("combobox")).toBeNull();
  fireEvent.pointerMove(target);
  expect(document.querySelector(".version-control-highlight")).toBeNull();
  fireEvent.keyDown(window, { key: "Control", ctrlKey: true });
  expect(document.querySelector(".version-control-highlight")).toBeInTheDocument();
  expect(screen.queryByRole("combobox")).toBeNull();
  fireEvent.keyUp(window, { key: "Control" });
  expect(document.querySelector(".version-control-highlight")).toBeNull();
  fireEvent.click(target, { ctrlKey: true, button: 0 });
  fireEvent.keyDown(window, { key: "e", code: "KeyE" });
  expect(screen.queryByRole("combobox")).toBeNull();
  fireEvent.pointerMove(target, { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  fireEvent.keyUp(window, { key: "Control" });
  fireEvent.blur(window);
  expect(screen.getByRole("combobox")).toBeInTheDocument();
  expect(document.querySelector('[data-version-selected="true"]')).toBeInTheDocument();
  fireEvent.click(screen.getByText("Close"));
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(document.querySelector(".version-control-highlight")).toBeNull();
});

it("selects the innermost block and keeps mouse clicks independent from keyboard selection", () => {
  const action = vi.fn();
  render(<VersionControlOverlay control={<select aria-label="Outer" />}>
    <section><span>Outer text</span><VersionControlOverlay control={<select aria-label="Inner" />}>
      <button onClick={action}>Inner text</button>
    </VersionControlOverlay></section>
  </VersionControlOverlay>);
  const inner = screen.getByText("Inner text");
  fireEvent.click(inner);
  expect(action).toHaveBeenCalledOnce();
  fireEvent.pointerMove(inner, { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  expect(action).toHaveBeenCalledOnce();
  expect(screen.getByRole("combobox", { name: "Inner" })).toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name: "Outer" })).toBeNull();
  fireEvent.pointerMove(screen.getByText("Outer text"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  expect(screen.getByRole("combobox", { name: "Outer" })).toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name: "Inner" })).toBeNull();
});

it("supports the physical E key in another layout and ignores composing/repeated keys", () => {
  render(<VersionControlOverlay control={<select aria-label="Version" />}><section>Target</section></VersionControlOverlay>);
  fireEvent.pointerMove(screen.getByText("Target"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true, isComposing: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true, repeat: true });
  expect(screen.queryByRole("combobox")).toBeNull();
  const event = new KeyboardEvent("keydown", { key: "у", code: "KeyE", ctrlKey: true, cancelable: true });
  act(() => window.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(true);
  expect(screen.getByRole("combobox")).toBeInTheDocument();
});

it("keeps the same tools DOM mounted and remeasures synchronously when the version changes", () => {
  const control = <div className="version-tools-row"><select aria-label="Stable version"><option>v1</option></select></div>;
  const view = render(<VersionControlOverlay version="v1" control={control}><section>Old version</section></VersionControlOverlay>);
  fireEvent.pointerMove(screen.getByText("Old version"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  const select = screen.getByRole("combobox");
  const row = select.parentElement!;
  view.rerender(<VersionControlOverlay version="v2" control={control}><section>New version</section></VersionControlOverlay>);
  expect(screen.getByRole("combobox")).toBe(select);
  expect(select.parentElement).toBe(row);
  expect(row).toBeInTheDocument();
});

it.each(["ltr", "rtl"])("anchors the toolbar at the component edge in %s", (direction) => {
  const style = document.createElement("style");
  style.textContent = styles;
  document.head.appendChild(style);
  const previousDirection = document.documentElement.getAttribute("dir");
  document.documentElement.setAttribute("dir", direction);
  const view = render(<VersionControlOverlay control={<div className="version-tools-row">Tools</div>}>
    <section style={{ padding: "40px 80px" }}>Padded component</section>
  </VersionControlOverlay>);
  try {
    fireEvent.pointerMove(screen.getByText("Padded component"), { ctrlKey: true });
    fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
    const computed = getComputedStyle(screen.getByText("Tools"));
    expect(computed.position).toBe("static");
    expect(computed.boxSizing).toBe("border-box");
    expect(computed.translate).toBe("none");
    const anchor = getComputedStyle(screen.getByText("Tools").parentElement!);
    expect(anchor.justifyContent).toBe("flex-start");
    expect(anchor.alignItems).toBe("flex-start");
  } finally {
    view.unmount();
    style.remove();
    if (previousDirection === null) document.documentElement.removeAttribute("dir");
    else document.documentElement.setAttribute("dir", previousDirection);
  }
});

it('keeps the handle at the right edge of a wide column instead of recentering it', () => {
  const style = document.createElement('style'); style.textContent = styles; document.head.appendChild(style);
  const anchor = document.createElement('div'); anchor.className = 'version-tools-anchor';
  anchor.innerHTML = '<div class="version-tools-row" data-grow-columns="true"><button class="editor-drag-handle"></button><select><option>Long component name</option></select></div>';
  document.body.appendChild(anchor);
  const grid = getComputedStyle(anchor.firstElementChild!);
  expect(grid.direction).toBe('rtl');
  expect(grid.justifyItems).toBe('start');
  anchor.remove(); style.remove();
});

it('uses three icon widths and two gaps for the expanded component selector', () => {
  const style = document.createElement('style'); style.textContent = styles; document.head.appendChild(style);
  const row = document.createElement('div'); row.className = 'version-tools-row';
  row.innerHTML = '<select class="version-tools-component-select"><option>Component</option></select>';
  document.body.appendChild(row);
  expect(getComputedStyle(row.querySelector('select')!).width).toBe('112px');
  expect(getComputedStyle(row.querySelector('select')!).minWidth).toBe('112px');
  row.remove(); style.remove();
});

it('keeps the component selector icon-sized near the right edge even outside grid mode', () => {
  const style = document.createElement('style'); style.textContent = styles; document.head.appendChild(style);
  const row = document.createElement('div'); row.className = 'version-tools-row'; row.dataset.nearRight = 'true';
  row.innerHTML = '<select class="version-tools-component-select"><option>Component</option></select>';
  document.body.appendChild(row);
  expect(getComputedStyle(row.querySelector('select')!).width).toBe('32px');
  expect(getComputedStyle(row.querySelector('select')!).minWidth).toBe('32px');
  row.remove(); style.remove();
});

it('keeps the component selector icon-sized when the panel grows upward', () => {
  const style = document.createElement('style'); style.textContent = styles; document.head.appendChild(style);
  const row = document.createElement('div'); row.className = 'version-tools-row'; row.dataset.growUp = 'true';
  row.innerHTML = '<select class="version-tools-component-select"><option>Component</option></select>';
  document.body.appendChild(row);
  expect(getComputedStyle(row.querySelector('select')!).width).toBe('32px');
  row.remove(); style.remove();
});

it('measures the handle immediately on selection without waiting for an animation frame', () => {
  vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    if (this.classList.contains('editor-drag-handle')) return { left: 0, top: 0, right: 32, bottom: 32, width: 32, height: 32 } as DOMRect;
    if (this.classList.contains('version-tools-row')) return { left: 0, top: 0, right: 200, bottom: 40, width: 200, height: 40 } as DOMRect;
    return { left: 0, top: 100, right: 800, bottom: 400, width: 800, height: 300 } as DOMRect;
  });
  render(<VersionControlOverlay control={<div className="version-tools-row"><button className="editor-drag-handle">Move</button></div>}><section>Target</section></VersionControlOverlay>);
  fireEvent.pointerMove(screen.getByText('Target'), { ctrlKey: true });
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  expect(screen.getByText('Move').closest('.version-tools-anchor')).toHaveStyle({ left: '300px', top: '252px' });
});

it('keeps the panel hidden until its initial width settles, then freezes its anchor', () => {
  let frame: FrameRequestCallback = () => {};
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { frame = callback; return 42; });
  let width = 522;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    if (this.classList.contains('editor-drag-handle')) return { left: 0, top: 0, right: 32, bottom: 32, width: 32, height: 32 } as DOMRect;
    if (this.classList.contains('version-tools-row')) return { left: 0, top: 0, right: width, bottom: 40, width, height: 40 } as DOMRect;
    return { left: 0, top: 100, right: 1000, bottom: 400, width: 1000, height: 300 } as DOMRect;
  });
  render(<VersionControlOverlay control={<div className="version-tools-row"><button className="editor-drag-handle">Move</button></div>}><section>Target</section></VersionControlOverlay>);
  fireEvent.pointerMove(screen.getByText('Target'), { ctrlKey: true });
  fireEvent.keyDown(window, { key: 'e', code: 'KeyE', ctrlKey: true });
  const anchor = screen.getByText('Move').closest<HTMLElement>('.version-tools-anchor')!;
  expect(anchor.style.opacity).toBe('0');
  width = 602;
  act(() => frame(16));
  expect(anchor.style.opacity).toBe('0');
  act(() => frame(32));
  act(() => frame(48));
  expect(anchor.style.opacity).toBe('1');
  expect(anchor.style.left).toBe('199px');
  width = 322;
  act(() => frame(64));
  expect(anchor.style.left).toBe('199px');
});

it('lets page actions participate as separate grid items', () => {
  const style = document.createElement('style'); style.textContent = styles; document.head.appendChild(style);
  const row = document.createElement('div'); row.className = 'version-tools-row'; row.dataset.growColumns = 'true';
  row.innerHTML = '<div class="page-placement-actions"><button>Visibility</button><button>Remove</button></div>';
  document.body.appendChild(row);
  expect(getComputedStyle(row.querySelector('.page-placement-actions')!).display).toBe('contents');
  expect(getComputedStyle(row).backgroundColor).toBe('rgba(0, 0, 0, 0)');
  row.remove(); style.remove();
});

it("keeps only the selected outline when Ctrl hovers another component", () => {
  render(<>
    <VersionControlOverlay control={<select aria-label="First version" />}><section>First component</section></VersionControlOverlay>
    <VersionControlOverlay control={<select aria-label="Second version" />}><section>Second component</section></VersionControlOverlay>
  </>);
  fireEvent.pointerMove(screen.getByText("First component"), { ctrlKey: true });
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  fireEvent.keyUp(window, { key: "Control" });
  fireEvent.pointerMove(screen.getByText("Second component"));
  fireEvent.keyDown(window, { key: "Control", ctrlKey: true });
  expect(document.querySelectorAll(".version-control-highlight")).toHaveLength(1);
  expect(screen.getByRole("combobox", { name: "First version" })).toBeInTheDocument();
  // Ctrl+E still selects the component under the pointer.
  fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
  expect(document.querySelectorAll(".version-control-highlight")).toHaveLength(1);
  expect(screen.getByRole("combobox", { name: "Second version" })).toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name: "First version" })).toBeNull();
});

it("detects the new section under a stationary pointer after scrolling with Ctrl held", () => {
  render(<>
    <VersionControlOverlay control={<select aria-label="First" />}><section>Scroll first</section></VersionControlOverlay>
    <VersionControlOverlay control={<select aria-label="Second" />}><section>Scroll second</section></VersionControlOverlay>
  </>);
  const first = screen.getByText("Scroll first"), second = screen.getByText("Scroll second");
  const original = Object.getOwnPropertyDescriptor(document, "elementFromPoint");
  const hit = vi.fn(() => second);
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: hit });
  try {
    const event = new Event("pointermove", { bubbles: true });
    Object.assign(event, { clientX: 120, clientY: 240, ctrlKey: true });
    fireEvent(first,event);
    fireEvent.scroll(window);
    expect(hit).toHaveBeenCalledWith(120,240);
    fireEvent.keyDown(window, { key: "e", code: "KeyE", ctrlKey: true });
    expect(screen.getByRole("combobox", { name: "Second" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "First" })).toBeNull();
  } finally {
    if (original) Object.defineProperty(document,"elementFromPoint",original);
    else Reflect.deleteProperty(document,"elementFromPoint");
  }
});
