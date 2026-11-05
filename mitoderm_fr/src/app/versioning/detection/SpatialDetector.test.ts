import { afterEach, expect, it, vi } from "vitest";
import { SpatialDetector } from "./SpatialDetector";
const detectors: SpatialDetector[] = [];
const elements: HTMLElement[] = [];
afterEach(() => { detectors.splice(0).forEach(detector => detector.dispose()); elements.splice(0).forEach(element => element.remove()); delete (document as any).elementFromPoint; });
function setup() { const detector = new SpatialDetector(); detectors.push(detector); return detector; }
it('excludes standalone editor tools without requiring the styled version-tools-row class', () => {
  const detector = setup(), a = root(0, 0);
  const controls = document.createElement('div'), button = document.createElement('button');
  controls.dataset.editorTools = ''; controls.append(button); a.element.append(controls);
  detector.register({ id: 'scene', roots: () => [a.element] });
  expect(detector.find({ x: 5, y: 5, node: button })).toBeNull();
});
function root(left: number, top: number, width = 100, height = 100) {
  const element = document.createElement("section");
  document.body.append(element); elements.push(element);
  let rect = { left, top, right: left + width, bottom: top + height, width, height };
  element.getBoundingClientRect = () => rect as DOMRect;
  return { element, resize(w: number, h: number) { width = w; height = h; rect = { ...rect, width, height, right: rect.left + width, bottom: rect.top + height }; }, move(x: number, y: number) { rect = { ...rect, left: x, top: y, right: x + width, bottom: y + height }; } };
}
it("filters by X then Y and confirms the DOM target", () => {
  const detector = setup(), a = root(0, 0), b = root(0, 200), c = root(200, 0);
  [a,b,c].forEach((item,index) => detector.register({ id: String(index), roots: () => [item.element] }));
  expect(detector.find({ x: 50, y: 250, node: b.element })?.id).toBe("1");
  expect(detector.find({ x: 50, y: 250, node: a.element })).toBeNull();
  expect(detector.find({ x: 150, y: 150, node: a.element })).toBeNull();
});
it("chooses the nearest root for nested components", () => {
  const detector = setup(), outer = root(0,0,500,500), inner = root(10,10);
  outer.element.append(inner.element);
  detector.register({ id: "inner", roots: () => [inner.element] });
  detector.register({ id: "outer", roots: () => [outer.element] });
  expect(detector.find({ x: 20, y: 20, node: inner.element })?.id).toBe("inner");
});
it("indexes fragment roots separately without filling their gap", () => {
  const detector = setup(), a = root(0,0), b = root(0,200);
  detector.register({ id: "fragment", roots: () => [a.element,b.element] });
  expect(detector.find({ x: 50,y: 250,node: b.element })?.id).toBe("fragment");
  expect(detector.find({ x: 50,y: 150,node: a.element })).toBeNull();
});
it("refreshes moved, resized and replaced roots and removes unregistered targets", () => {
  const detector = setup(), a = root(0,0), b = root(300,300);
  let roots = [a.element];
  const unregister = detector.register({ id: "moving", roots: () => roots });
  a.move(200,200); detector.refresh();
  expect(detector.find({ x: 10,y: 10,node: a.element })).toBeNull();
  expect(detector.find({ x: 210,y: 210,node: a.element })?.id).toBe("moving");
  a.resize(10,10); detector.refresh();
  expect(detector.find({ x: 220,y: 220,node: a.element })).toBeNull();
  roots = [b.element]; detector.refresh();
  expect(detector.find({ x: 310,y: 310,node: b.element })?.id).toBe("moving");
  unregister();
  expect(detector.find({ x: 310,y: 310,node: b.element })).toBeNull();
});
it("tracks layout changes each animation frame and stops after the last registration", () => {
  let callback: FrameRequestCallback = () => {};
  vi.spyOn(window, "requestAnimationFrame").mockImplementation(fn => { callback = fn; return 7; });
  const cancel = vi.spyOn(window,"cancelAnimationFrame");
  const detector = setup(), a = root(0,0);
  const unregister = detector.register({ id: "a", roots: () => [a.element] });
  a.move(500,500); callback(1);
  expect(detector.find({ x: 510,y: 510,node: a.element })?.id).toBe("a");
  unregister(); expect(cancel).toHaveBeenCalledWith(7);
});
it("uses browser hit testing when no event target is supplied", () => {
  const detector = setup(), a = root(0,0);
  Object.defineProperty(document,"elementFromPoint", { configurable: true, value: vi.fn(() => a.element) });
  detector.register({ id: "a", roots: () => [a.element] });
  expect(detector.find({ x: 5,y: 5 })?.id).toBe("a");
});
