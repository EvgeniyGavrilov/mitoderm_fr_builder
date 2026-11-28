import { expect, it } from "vitest";
import { normalizeTextLight, DEFAULT_TEXT_LIGHT } from "./textLightSettings";
it("bounds malformed text-only preview settings without touching the scene settings contract", () => {
  expect(normalizeTextLight({ intensity: Infinity, glow: -1, diffusion: 10, color: "bad" })).toEqual({
    filamentLighting: true, extraLight: false, positionX: 0, positionY: 0, positionZ: 0, letterCase: DEFAULT_TEXT_LIGHT.letterCase, fontSize: 100, intensity: DEFAULT_TEXT_LIGHT.intensity, glow: 0, diffusion: .12, distortion: DEFAULT_TEXT_LIGHT.distortion, color: DEFAULT_TEXT_LIGHT.color,
  });
  expect(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, intensity: 0 }).intensity).toBe(0);
});

it("keeps distortion bounded and permits a true zero", () => {
  expect(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, distortion: 0 }).distortion).toBe(0);
  expect(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, distortion: 50 }).distortion).toBe(4);
  expect(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, distortion: NaN }).distortion).toBe(DEFAULT_TEXT_LIGHT.distortion);
});

it("normalizes optional typography settings and bounds text size", () => {
  expect(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, fontSize: 1000 }).fontSize).toBe(150);
  expect(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, fontSize: -1 }).fontSize).toBe(50);
  expect(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, fontSize: NaN }).fontSize).toBe(100);
  expect(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, letterCase: "invalid" as never }).letterCase).toBe(DEFAULT_TEXT_LIGHT.letterCase);
});

it("clamps text offsets and restores invalid coordinates to the original position", () => {
  const result = normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, positionX: 99, positionY: -99, positionZ: NaN });
  expect([result.positionX, result.positionY, result.positionZ]).toEqual([5, -3, 0]);
  expect(normalizeTextLight({ ...DEFAULT_TEXT_LIGHT, positionZ: 99 }).positionZ).toBe(6);
});
