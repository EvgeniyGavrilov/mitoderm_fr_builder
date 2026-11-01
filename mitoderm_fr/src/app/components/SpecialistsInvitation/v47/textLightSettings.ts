export type TextLightSettings = { intensity: number; glow: number; diffusion: number; color: string; distortion?: number; letterCase?: "upper" | "lower" | "title"; fontSize?: number; positionX?: number; positionY?: number; positionZ?: number; extraLight?: boolean; filamentLighting?: boolean };
export const DEFAULT_TEXT_LIGHT: Readonly<Required<TextLightSettings>> = Object.freeze({ intensity: 1, glow: .45, diffusion: .038, color: "#d8bd7e", distortion: .6, letterCase: "lower", fontSize: 100, positionX: 0, positionY: 0, positionZ: 0, extraLight: false, filamentLighting: true });
export function normalizeTextLight(settings: TextLightSettings): Required<TextLightSettings> {
  const clamp = (value: number, min: number, max: number, fallback: number) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  return {
    intensity: clamp(settings.intensity, 0, 2, DEFAULT_TEXT_LIGHT.intensity),
    glow: clamp(settings.glow, 0, 2, DEFAULT_TEXT_LIGHT.glow),
    diffusion: clamp(settings.diffusion, .008, .12, DEFAULT_TEXT_LIGHT.diffusion),
    distortion: clamp(settings.distortion ?? DEFAULT_TEXT_LIGHT.distortion, 0, 4, DEFAULT_TEXT_LIGHT.distortion),
    letterCase: settings.letterCase === "upper" || settings.letterCase === "title" ? settings.letterCase : "lower",
    fontSize: clamp(settings.fontSize ?? 100, 50, 150, 100),
    positionX: clamp(settings.positionX ?? 0, -5, 5, 0),
    positionY: clamp(settings.positionY ?? 0, -3, 8, 0),
    positionZ: clamp(settings.positionZ ?? 0, -6, 6, 0),
    extraLight: settings.extraLight === true,
    filamentLighting: settings.filamentLighting !== false,
    color: /^#[0-9a-f]{6}$/i.test(settings.color) ? settings.color : DEFAULT_TEXT_LIGHT.color,
  };
}
