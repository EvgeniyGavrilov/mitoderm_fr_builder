import "@testing-library/jest-dom/vitest";
import { applyVersionConfig } from "@app/versioning/versions";
import configuredVersions from "@app/versioning/component-versions.json";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

beforeEach(() => {
  applyVersionConfig(configuredVersions);
  localStorage.clear();
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";

  // jsdom has no layout/viewport or canvas renderer. Translation tests keep
  // the real components and language context, while stubbing browser graphics.
  vi.stubGlobal("IntersectionObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal("matchMedia", vi.fn((query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.removeAttribute("lang");
  document.documentElement.removeAttribute("dir");
  document.head.querySelector('meta[name="description"]')?.remove();
  document.title = "";
  vi.unstubAllGlobals();
});
