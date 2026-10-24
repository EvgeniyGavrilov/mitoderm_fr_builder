import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BufferGeometry, ShaderMaterial } from "three";
import { mountParticleScene } from "./particleScene";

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
afterEach(() => { teardown?.(); teardown = undefined; host.remove(); vi.restoreAllMocks(); });

it("renders one canvas, resizes it, and disposes GPU resources and subscriptions", () => {
  const geometry = vi.spyOn(BufferGeometry.prototype, "dispose");
  const material = vi.spyOn(ShaderMaterial.prototype, "dispose");
  teardown = mountParticleScene(host);
  expect(host.querySelectorAll("canvas")).toHaveLength(1);
  expect(graphics.setSize).toHaveBeenLastCalledWith(1200, 640);
  Object.defineProperty(host, "clientWidth", { value: 390 });
  resized();
  expect(graphics.setSize).toHaveBeenLastCalledWith(390, 640);
  teardown(); teardown = undefined;
  expect(callbacks.size).toBe(0);
  expect(host.children).toHaveLength(0);
  expect(geometry).toHaveBeenCalledOnce();
  expect(material).toHaveBeenCalledOnce();
  expect(graphics.dispose).toHaveBeenCalledOnce();
  expect(graphics.forceContextLoss).toHaveBeenCalledOnce();
  expect(disconnect).toHaveBeenCalledTimes(2);
  expect(motionRemove).toHaveBeenCalledWith("change", motionChange);
});

it("animates over time and pauses outside the viewport", () => {
  teardown = mountParticleScene(host);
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
  teardown = mountParticleScene(host);
  expect(graphics.render).toHaveBeenCalled();
  expect(callbacks.size).toBe(0);
  reduced = false; motionChange();
  expect(callbacks.size).toBe(1);
  reduced = true; motionChange();
  expect(callbacks.size).toBe(0);
});

it("pauses when the tab is hidden and resumes without duplicate loops", () => {
  teardown = mountParticleScene(host);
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
  teardown = mountParticleScene(host);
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
  expect(() => { teardown = mountParticleScene(host); }).not.toThrow();
  expect(host.children).toHaveLength(0);
  expect(callbacks.size).toBe(0);
});

it("uses faster, wider particle drift while keeping elapsed time in seconds", () => {
  teardown = mountParticleScene(host);
  const material = graphics.render.mock.calls.at(-1)![0].children[0].material;
  expect(material.uniforms.driftSpeed.value).toBeGreaterThanOrEqual(0.6);
  expect(material.uniforms.driftRadius.value).toBeGreaterThanOrEqual(0.8);
  expect(material.vertexShader).toContain("uniform float driftSpeed");
  expect(material.vertexShader).toContain("uniform float driftRadius");
});
