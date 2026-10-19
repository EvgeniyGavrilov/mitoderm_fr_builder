import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Component } from "./Component";
import { SpotlightImageMask, SPOTLIGHT_IMAGE_MASK_COMPONENT_ID } from "../index";
import { setComponentVersion } from "@app/versioning/versions";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { languageCycle, translationChecks } from "@test/translationChecks";
import source from "./Component.tsx?raw";
import mobileBase from "@imports/hero-mobile-base.png";
import mobileGlow from "@imports/hero-mobile-glow.png";
translationChecks("SpotlightImageMask v2", source);
const props = { imgTopSrc: "/wide-base.png", imgBottomSrc: "/wide-glow.png", className: "custom-frame", radius: 230, followDelay: 0 };
let narrow = false, calm = false;
let change: (() => void)[];
let images: FakeImage[];
let frames: Map<number, FrameRequestCallback>;
let next: number;
let resized: () => void;
let rect: { width: number; height: number };
const drawImage = vi.fn(), disconnect = vi.fn(), removeMedia = vi.fn();
class FakeImage {
  src = ""; naturalWidth = 1920; naturalHeight = 819;
  onload: (() => void) | null = null; onerror: (() => void) | null = null;
  constructor() { images.push(this); }
}
const flush = () => act(() => {
  const queued = [...frames]; frames.clear();
  queued.forEach(([, callback]) => callback(1000));
});
const load = () => act(() => images.slice(-2).forEach(image => image.onload?.()));
beforeEach(() => {
  narrow = calm = false; change = []; images = []; frames = new Map(); next = 0;
  rect = { width: 1200, height: 700 }; vi.clearAllMocks();
  vi.stubGlobal("Image", FakeImage);
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() { return query === "(max-width: 767px)" ? narrow : query === "(prefers-reduced-motion: reduce)" ? calm : false; },
    addEventListener: (_: string, cb: () => void) => change.push(cb), removeEventListener: removeMedia,
  }));
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frames.set(++next, callback); return next; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("ResizeObserver", class { constructor(callback: () => void) { resized = callback; } observe() {} disconnect = disconnect; });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ ...rect, x: 0, y: 0, top: 0, left: 0, right: rect.width, bottom: rect.height, toJSON() {} }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage, clearRect: vi.fn(), setTransform: vi.fn(), fillRect: vi.fn(),
    createRadialGradient: () => ({ addColorStop: vi.fn() }),
  } as unknown as CanvasRenderingContext2D);
});
afterEach(() => { cleanup(); setComponentVersion(SPOTLIGHT_IMAGE_MASK_COMPONENT_ID, null); vi.restoreAllMocks(); });

it("swaps both images at the 767px breakpoint and restores desktop props, cleaning old loads", () => {
  const view = render(<Component {...props} />);
  expect(images.map(image => image.src)).toEqual([props.imgTopSrc, props.imgBottomSrc]);
  const old = images.slice(); load(); flush();
  expect(view.container.firstChild).toHaveAttribute("data-state", "ready");
  narrow = true; act(() => change.forEach(cb => cb()));
  expect(images.slice(-2).map(image => image.src)).toEqual([mobileBase, mobileGlow]);
  expect(view.container.firstChild).toHaveAttribute("data-state", "loading");
  expect(old.every(image => image.onload === null && image.onerror === null)).toBe(true);
  narrow = false; act(() => change.forEach(cb => cb()));
  expect(images.slice(-2).map(image => image.src)).toEqual([props.imgTopSrc, props.imgBottomSrc]);
  expect(view.container.firstChild).toHaveClass("custom-frame");
});

it("accepts a custom matched mobile pair without changing desktop sources", () => {
  narrow = true;
  render(<Component {...props} mobileSources={{ imgTopSrc: "/portrait-base.png", imgBottomSrc: "/portrait-glow.png" }} />);
  expect(images.map(image => image.src)).toEqual(["/portrait-base.png", "/portrait-glow.png"]);
});

it.each([[1200, 700, 1920, 819], [390, 844, 853, 1844], [844, 390, 1920, 819]])("covers %ix%i with registered base/glow layers", (width, height, imageWidth, imageHeight) => {
  rect = { width, height };
  const view = render(<Component {...props} />);
  images.forEach(image => { image.naturalWidth = imageWidth; image.naturalHeight = imageHeight; });
  load(); flush();
  const base = drawImage.mock.calls.find(call => call[0] === images[0])!;
  const glow = drawImage.mock.calls.find(call => call[0] === images[1])!;
  expect(glow.slice(1)).toEqual(base.slice(1));
  expect(base[3]).toBeGreaterThanOrEqual(width); expect(base[4]).toBeGreaterThanOrEqual(height);
  expect(base[1]).toBeCloseTo((width-base[3])/2); expect(base[2]).toBeCloseTo((height-base[4])/2);
  rect = { width: 640, height: 900 }; act(() => resized()); flush();
  expect(view.container.querySelector("canvas")!.width).toBe(640 * Math.min(window.devicePixelRatio || 1, 2));
});

it("falls back on image errors and cancels rendering/subscriptions on unmount", () => {
  const view = render(<Component {...props} />);
  load(); expect(frames.size).toBe(1);
  act(() => images[1].onerror?.()); expect(frames.size).toBe(0);
  expect(view.container.firstChild).toHaveAttribute("data-state", "fallback");
  view.unmount(); expect(disconnect).toHaveBeenCalled(); expect(removeMedia).toHaveBeenCalledTimes(2);
  expect(images.every(image => image.onload === null && image.onerror === null)).toBe(true);
});

it("renders the lit frame without continuous animation for reduced motion", () => {
  calm = true; render(<Component {...props} />); load(); flush();
  expect(drawImage.mock.calls.at(-1)![0]).toBe(images[1]); expect(frames.size).toBe(0);
});

it("preserves props and language through public v1 → v2 → v1 switching", async () => {
  const view = renderWithLanguage(<SpotlightImageMask {...props} />);
  await languageCycle(view, () => {
    for (const version of ["v1", "v2", "v1"]) {
      act(() => setComponentVersion(SPOTLIGHT_IMAGE_MASK_COMPONENT_ID, version));
      expect(view.target.querySelector("canvas")).toBeInTheDocument();
      expect(Boolean(view.target.querySelector(".SpotlightImageMask-v2"))).toBe(version === "v2");
      expect(view.target.querySelector(".custom-frame")).toBeInTheDocument();
    }
  });
});
