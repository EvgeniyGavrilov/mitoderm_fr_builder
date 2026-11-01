import { SpotLight } from "three";
import { expect, it } from "vitest";
import { applyLightSettings, DEFAULT_LIGHT_SETTINGS } from "./lightSettings";
it("preserves the current default light and applies direction, distance, color and beam without replacing it", () => {
  const key = new SpotLight();
  applyLightSettings(key, { ...DEFAULT_LIGHT_SETTINGS });
  expect(key.position.distanceTo(key.target.position)).toBeCloseTo(DEFAULT_LIGHT_SETTINGS.distance);
  expect(key.intensity).toBe(DEFAULT_LIGHT_SETTINGS.intensity);
  applyLightSettings(key, { ...DEFAULT_LIGHT_SETTINGS, azimuth: 90, elevation: 30, distance: 20, targetX: 1, targetY: 2, targetZ: 3, intensity: 400, color: "#ff0000", beam: 20, softness: 0.2 });
  expect(key.position.distanceTo(key.target.position)).toBeCloseTo(20);
  expect(key.position.x).toBeCloseTo(1 + Math.sqrt(3) * 10);
  expect(key.position.y).toBeCloseTo(12); expect(key.position.z).toBeCloseTo(3);
  expect(key.color.getHexString()).toBe("ff0000"); expect(key.intensity).toBe(400);
  expect(key.angle).toBeCloseTo(Math.PI / 9); expect(key.penumbra).toBe(0.2);
  expect(key.shadow.camera.far).toBeGreaterThan(20);
});
it("keeps malformed values finite and permits turning the light off", () => {
  const key = new SpotLight();
  applyLightSettings(key, { ...DEFAULT_LIGHT_SETTINGS, distance: NaN, elevation: Infinity, intensity: 0, color: "broken", beam: 200 });
  expect(key.position.toArray().every(Number.isFinite)).toBe(true);
  expect(key.intensity).toBe(0); expect(key.angle).toBeLessThan(Math.PI / 2);
  expect(key.color.getHexString()).toBe("ffe6b2");
});

it("softens both the beam edge and shadow filtering without adding a light", () => {
  const key = new SpotLight();
  applyLightSettings(key, { ...DEFAULT_LIGHT_SETTINGS, softness: 0 });
  const sharpRadius = key.shadow.radius;
  applyLightSettings(key, { ...DEFAULT_LIGHT_SETTINGS, softness: 1 });
  expect(key.penumbra).toBe(1);
  expect(key.shadow.radius).toBeGreaterThan(sharpRadius);
  expect(key.shadow.radius).toBeLessThanOrEqual(6);
});
