import savedSettings from "./light-settings.json";
import type { SpotLight } from "three";

export type LightSettings = {
  azimuth: number; elevation: number; distance: number;
  targetX: number; targetY: number; targetZ: number;
  intensity: number; color: string; beam: number; softness: number;
};
export const DEFAULT_LIGHT_SETTINGS: Readonly<LightSettings> = Object.freeze(savedSettings satisfies LightSettings);
const bounded = (n: number, low: number, high: number, fallback: number) => Number.isFinite(n) ? Math.max(low, Math.min(high, n)) : fallback;

/** Apply editor controls to the existing spotlight; no scene remount or storage. */
export function applyLightSettings(key: SpotLight, settings: LightSettings) {
  const angle = bounded(settings.azimuth, -180, 180, 0) * Math.PI / 180;
  const elevation = bounded(settings.elevation, 5, 85, DEFAULT_LIGHT_SETTINGS.elevation) * Math.PI / 180;
  const distance = bounded(settings.distance, 3, 30, DEFAULT_LIGHT_SETTINGS.distance);
  key.target.position.set(
    bounded(settings.targetX, -5, 5, 0), bounded(settings.targetY, -5, 5, -0.3), bounded(settings.targetZ, -5, 5, 0));
  key.position.set(
    Math.sin(angle) * Math.cos(elevation) * distance,
    Math.sin(elevation) * distance,
    Math.cos(angle) * Math.cos(elevation) * distance).add(key.target.position);
  key.intensity = bounded(settings.intensity, 0, 600, DEFAULT_LIGHT_SETTINGS.intensity);
  key.color.set(/^#[0-9a-f]{6}$/i.test(settings.color) ? settings.color : DEFAULT_LIGHT_SETTINGS.color);
  key.angle = bounded(settings.beam, 5, 85, DEFAULT_LIGHT_SETTINGS.beam) * Math.PI / 180;
  key.penumbra = bounded(settings.softness, 0, 1, 0.75);
  key.shadow.radius = .5 + 5.5 * key.penumbra;
  key.distance = Math.max(32, distance + 12);
  key.shadow.camera.far = Math.max(28, distance + 12);
  key.shadow.camera.updateProjectionMatrix();
  key.target.updateMatrixWorld(true);
}
