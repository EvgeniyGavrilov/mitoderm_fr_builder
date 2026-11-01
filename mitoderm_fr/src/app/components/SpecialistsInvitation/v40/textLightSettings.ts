export type TextLightSettings = { intensity: number; glow: number; diffusion: number; color: string };
export const DEFAULT_TEXT_LIGHT: Readonly<TextLightSettings> = Object.freeze({ intensity: 1, glow: .45, diffusion: .038, color: "#d8bd7e" });
export function normalizeTextLight(settings: TextLightSettings): TextLightSettings {
  const clamp = (value: number, min: number, max: number, fallback: number) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  return {
    intensity: clamp(settings.intensity, 0, 2, DEFAULT_TEXT_LIGHT.intensity),
    glow: clamp(settings.glow, 0, 2, DEFAULT_TEXT_LIGHT.glow),
    diffusion: clamp(settings.diffusion, .008, .12, DEFAULT_TEXT_LIGHT.diffusion),
    color: /^#[0-9a-f]{6}$/i.test(settings.color) ? settings.color : DEFAULT_TEXT_LIGHT.color,
  };
}
