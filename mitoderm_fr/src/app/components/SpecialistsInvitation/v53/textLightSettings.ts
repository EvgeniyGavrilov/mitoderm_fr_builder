import savedSettings from "./text-light-settings.json";
export type TextLightSettings = { intensity: number; glow: number; diffusion: number; color: string; distortion?: number; letterCase?: "upper" | "lower" | "title"; fontSize?: number; positionX?: number; positionY?: number; positionZ?: number; extraLight?: boolean; filamentLighting?: boolean };
export const DEFAULT_TEXT_LIGHT: Readonly<Required<TextLightSettings>> = Object.freeze({ ...savedSettings, letterCase: savedSettings.letterCase === "upper" || savedSettings.letterCase === "title" ? savedSettings.letterCase : "lower" });
export function normalizeTextLight(settings: TextLightSettings): Required<TextLightSettings> {
  const clamp = (value: number, min: number, max: number, fallback: number) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  return {
    intensity: clamp(settings.intensity, 0, 2, DEFAULT_TEXT_LIGHT.intensity),
    glow: clamp(settings.glow, 0, 2, DEFAULT_TEXT_LIGHT.glow),
    diffusion: clamp(settings.diffusion, .008, .12, DEFAULT_TEXT_LIGHT.diffusion),
    distortion: clamp(settings.distortion ?? DEFAULT_TEXT_LIGHT.distortion, 0, 4, DEFAULT_TEXT_LIGHT.distortion),
    letterCase: settings.letterCase === "upper" || settings.letterCase === "lower" || settings.letterCase === "title" ? settings.letterCase : DEFAULT_TEXT_LIGHT.letterCase,
    fontSize: clamp(settings.fontSize ?? 100, 50, 150, 100),
    positionX: clamp(settings.positionX ?? 0, -5, 5, 0),
    positionY: clamp(settings.positionY ?? 0, -3, 8, 0),
    positionZ: clamp(settings.positionZ ?? 0, -6, 6, 0),
    extraLight: settings.extraLight === true,
    filamentLighting: settings.filamentLighting !== false,
    color: /^#[0-9a-f]{6}$/i.test(settings.color) ? settings.color : DEFAULT_TEXT_LIGHT.color,
  };
}
