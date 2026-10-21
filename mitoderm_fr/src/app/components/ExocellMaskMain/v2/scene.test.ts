import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BufferGeometry, ShaderMaterial, Mesh, BoxGeometry, Raycaster } from "three";
import { mountScene } from "./scene";

const graphics = vi.hoisted(() => ({
  render: vi.fn(), dispose: vi.fn(), forceContextLoss: vi.fn(),
  setSize: vi.fn(), setPixelRatio: vi.fn(), fail: false,
}));
vi.mock("three", async (load) => {
  const actual = await load<typeof import("three")>();
  return { ...actual, WebGLRenderer: class {
    domElement = document.createElement("canvas");
    render = graphics.render;
    dispose = graphics.dispose;
    forceContextLoss = graphics.forceContextLoss;
    setSize = graphics.setSize;
    setPixelRatio = graphics.setPixelRatio;
    constructor() { if (graphics.fail) throw new Error("WebGL unavailable"); }
  } };
});
let host: HTMLDivElement;
let reduced = false;
let motionChange: () => void;
let intersect: (entries: { isIntersecting: boolean }[]) => void;
let resized: () => void;
let motionRemove: ReturnType<typeof vi.fn>;
let disconnect: ReturnType<typeof vi.fn>;
let callbacks: Map<number, FrameRequestCallback>;
let nextFrame: number;
let teardown: (() => void) | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    fillRect: vi.fn(), fillText: vi.fn(), createLinearGradient: () => ({ addColorStop: vi.fn() }),
  } as unknown as CanvasRenderingContext2D);
  graphics.fail = false;
  reduced = false;
  callbacks = new Map();
  nextFrame = 1;
  motionRemove = vi.fn();
  disconnect = vi.fn();
  host = document.createElement("div");
  Object.defineProperties(host, { clientWidth: { value: 1200, configurable: true }, clientHeight: { value: 640 } });
  document.body.append(host);
  vi.stubGlobal("matchMedia", () => ({ get matches() { return reduced; },
    addEventListener: (_: string, cb: () => void) => { motionChange = cb; }, removeEventListener: motionRemove,
  }));
  vi.stubGlobal("ResizeObserver", class {
    constructor(cb: () => void) { resized = cb; }
    observe() {}
    disconnect = disconnect;
  });
  vi.stubGlobal("IntersectionObserver", class {
    constructor(cb: typeof intersect) { intersect = cb; }
    observe() {}
    disconnect = disconnect;
  });
  vi.stubGlobal("requestAnimationFrame", vi.fn((cb: FrameRequestCallback) => {
    const id = nextFrame++; callbacks.set(id, cb); return id;
  }));
  vi.stubGlobal("cancelAnimationFrame", vi.fn((id: number) => { callbacks.delete(id); }));
});
afterEach(() => { teardown?.(); teardown = undefined; host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("renders one canvas, resizes it, and disposes GPU resources and subscriptions", () => {
  const geometry = vi.spyOn(BufferGeometry.prototype, "dispose");
  const material = vi.spyOn(ShaderMaterial.prototype, "dispose");
  teardown = mountScene(host);
  expect(host.querySelectorAll("canvas")).toHaveLength(1);
  expect(graphics.setSize).toHaveBeenLastCalledWith(1200, 640);
  Object.defineProperty(host, "clientWidth", { value: 390 });
  resized();
  expect(graphics.setSize).toHaveBeenLastCalledWith(390, 640);
  teardown(); teardown = undefined;
  expect(callbacks.size).toBe(0);
  expect(host.children).toHaveLength(0);
  expect(geometry).toHaveBeenCalledTimes(3);
  expect(material).toHaveBeenCalledTimes(2);
  expect(graphics.dispose).toHaveBeenCalledOnce();
  expect(graphics.forceContextLoss).toHaveBeenCalledOnce();
  expect(disconnect).toHaveBeenCalledTimes(2);
  expect(motionRemove).toHaveBeenCalledWith("change", motionChange);
});

it("animates over time and pauses outside the viewport", () => {
  teardown = mountScene(host);
  const runFrame = (time: number) => {
    const [id, cb] = callbacks.entries().next().value!;
    callbacks.delete(id); cb(time);
  };
  runFrame(1000); runFrame(1032);
  const material = graphics.render.mock.calls.at(-1)![0].children[0].material;
  expect(material.uniforms.time.value).toBeCloseTo(0.032);
  intersect([{ isIntersecting: false }]);
  expect(callbacks.size).toBe(0);
  intersect([{ isIntersecting: true }]);
  expect(callbacks.size).toBe(1);
});

it("renders a static scene for reduced motion and responds to preference changes", () => {
  reduced = true;
  teardown = mountScene(host);
  expect(graphics.render).toHaveBeenCalled();
  expect(callbacks.size).toBe(0);
  reduced = false; motionChange();
  expect(callbacks.size).toBe(1);
  reduced = true; motionChange();
  expect(callbacks.size).toBe(0);
});

it("pauses when the tab is hidden and resumes without duplicate loops", () => {
  teardown = mountScene(host);
  const hidden = vi.spyOn(document, "hidden", "get");
  hidden.mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(callbacks.size).toBe(0);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(callbacks.size).toBe(1);
});

it("pauses on context loss and resumes after restoration", () => {
  teardown = mountScene(host);
  const canvas = host.querySelector("canvas")!;
  const event = new Event("webglcontextlost", { cancelable: true });
  canvas.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(callbacks.size).toBe(0);
  canvas.dispatchEvent(new Event("webglcontextrestored"));
  expect(callbacks.size).toBe(1);
});

it("leaves the CSS fallback intact when WebGL is unavailable", () => {
  graphics.fail = true;
  expect(() => { teardown = mountScene(host); }).toThrow("WebGL unavailable");
  expect(host.children).toHaveLength(0);
  expect(callbacks.size).toBe(0);
});

it("draws the atmosphere before the opaque box, leaving bubbles in the transparent pass", () => {
  teardown = mountScene(host);
  const scene = graphics.render.mock.calls.at(-1)![0];
  const meshes = scene.children.filter((child: unknown) => child instanceof Mesh) as Mesh[];
  const box = meshes.find(mesh => mesh.geometry instanceof BoxGeometry)!;
  const smoke = meshes.find(mesh => mesh.renderOrder === -10)!;
  expect(box).toBeDefined();
  expect(box.rotation.y).toBeGreaterThan(0);
  // Three renders the opaque queue first, regardless of transparent renderOrder.
  expect(smoke.material).toMatchObject({ transparent: false, depthTest: false, depthWrite: false });
  expect(smoke.renderOrder).toBeLessThan(box.renderOrder);
  expect(Array.isArray(box.material) && box.material.every(material => !material.transparent)).toBe(true);
  const bubbles = meshes.filter(mesh => mesh !== smoke && mesh !== box);
  expect(bubbles).toHaveLength(19);
  for (const bubble of bubbles) expect(bubble.material).toMatchObject({ transparent: true, depthTest: true });
});

it("orbits bubbles through the front and back of the box with real geometric occlusion", () => {
  teardown = mountScene(host);
  const [scene, camera] = graphics.render.mock.calls.at(-1)!;
  const meshes = scene.children.filter((child: unknown) => child instanceof Mesh) as Mesh[];
  const box = meshes.find(mesh => mesh.geometry instanceof BoxGeometry)!;
  const bubble = meshes.filter(mesh => mesh !== box && mesh.renderOrder !== -10)[0];
  let now = 1000;
  const advance = (seconds: number) => {
    const frame = () => {
      const [id, cb] = callbacks.entries().next().value!;
      callbacks.delete(id); cb(now); now += 50;
    };
    frame();
    for (let i = 0; i < Math.round(seconds * 20); i++) frame();
  };
  advance(13.1);
  expect(bubble.position.z).toBeGreaterThan(box.position.z + .5);
  // Continue to the opposite side of the same orbit.
  advance(26.2);
  expect(bubble.position.z).toBeLessThan(box.position.z - .5);
  scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  const ray = new Raycaster(camera.position, bubble.position.clone().sub(camera.position).normalize());
  const hits = ray.intersectObjects([box, bubble]);
  expect(hits[0]?.object).toBe(box);
  expect(hits.some(hit => hit.object === bubble)).toBe(true);
  expect(Array.isArray(box.material) && box.material.every(material => material.depthWrite && material.depthTest)).toBe(true);
  expect(bubble.material).toMatchObject({ depthTest: true });
});

it.each([390, 768, 1200, 1920])("exposes the left side and a thicker package at viewport width %i", (width) => {
  Object.defineProperty(host, "clientWidth", { value: width });
  teardown = mountScene(host);
  const [scene, camera] = graphics.render.mock.calls.at(-1)!;
  const box = scene.children.find((child: unknown) => child instanceof Mesh && child.geometry instanceof BoxGeometry) as Mesh<BoxGeometry>;
  scene.updateMatrixWorld(true);
  const eye = box.worldToLocal(camera.position.clone());
  // The eye must be beyond the left face, not merely to the left of centre.
  expect(eye.x).toBeLessThan(-box.geometry.parameters.width / 2);
  expect(eye.z).toBeGreaterThan(box.geometry.parameters.depth / 2);
  expect(box.geometry.parameters.depth).toBeCloseTo(.30);
});
