export type TextLightSettings = { intensity: number; glow: number; diffusion: number; color: string; distortion?: number };
export const DEFAULT_TEXT_LIGHT: Readonly<Required<TextLightSettings>> = Object.freeze({ intensity: 1, glow: .45, diffusion: .038, color: "#d8bd7e", distortion: .6 });
export function normalizeTextLight(settings: TextLightSettings): Required<TextLightSettings> {
  const clamp = (value: number, min: number, max: number, fallback: number) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  return {
    intensity: clamp(settings.intensity, 0, 2, DEFAULT_TEXT_LIGHT.intensity),
    glow: clamp(settings.glow, 0, 2, DEFAULT_TEXT_LIGHT.glow),
    diffusion: clamp(settings.diffusion, .008, .12, DEFAULT_TEXT_LIGHT.diffusion),
    distortion: clamp(settings.distortion ?? DEFAULT_TEXT_LIGHT.distortion, 0, 4, DEFAULT_TEXT_LIGHT.distortion),
    color: /^#[0-9a-f]{6}$/i.test(settings.color) ? settings.color : DEFAULT_TEXT_LIGHT.color,
  };
}
