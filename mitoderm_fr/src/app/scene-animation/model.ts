import { cubicBezierEase, samplePath, validMotion, validSpin, validTiming, type MotionPath, type Spin, type BezierTiming } from './motion';

/** Renderer-independent document. Positions/rotations are offsets; scales are multipliers. */
export const properties = {
  x: ['Позиция X', -100, 100, .05, 0], y: ['Позиция Y', -100, 100, .05, 0], z: ['Позиция Z', -100, 100, .05, 0],
  rx: ['Поворот X, °', -360000, 360000, 1, 0], ry: ['Поворот Y, °', -360000, 360000, 1, 0], rz: ['Поворот Z, °', -360000, 360000, 1, 0],
  sx: ['Масштаб X', .01, 20, .05, 1], sy: ['Масштаб Y', .01, 20, .05, 1], sz: ['Масштаб Z', .01, 20, .05, 1],
  visible: ['Видимость', 0, 1, 1, 1], opacity: ['Непрозрачность', 0, 1, .01, 1],
  roughness: ['Шероховатость', 0, 1, .01, .5], metalness: ['Металличность', 0, 1, .01, 0],
  red: ['Цвет · R', 0, 1, .01, 1], green: ['Цвет · G', 0, 1, .01, 1], blue: ['Цвет · B', 0, 1, .01, 1],
  intensity: ['Интенсивность света', 0, 5000, 1, 100],
  speed: ['Скорость падения', 0, 5, .05, 1], density: ['Количество частиц, %', 0, 100, 1, 100], particleSize: ['Размер частиц', .1, 10, .1, 1],
  textIntensity: ['Текст · интенсивность', 0, 2, .01, 1], glow: ['Текст · свечение', 0, 2, .01, 1],
  textRed: ['Текст · цвет R', 0, 1, .01, 1], textGreen: ['Текст · цвет G', 0, 1, .01, 1], textBlue: ['Текст · цвет B', 0, 1, .01, 1],
  diffusion: ['Текст · рассеивание', .008, .12, .001, .04], distortion: ['Текст · искажение', 0, 4, .05, 0],
  fontSize: ['Текст · размер, %', 50, 150, 1, 100], textX: ['Текст · исходный X', -5, 5, .05, 0], textY: ['Текст · исходный Y', -3, 8, .05, 0], textZ: ['Текст · исходный Z', -6, 6, .05, 0],
  extraLight: ['Текст · дополнительный свет', 0, 1, 1, 0], filamentLighting: ['Текст · свет нити', 0, 1, 1, 1],
  azimuth: ['Свет · азимут', -180, 180, 1, 0], elevation: ['Свет · высота, °', 5, 85, 1, 45], lightDistance: ['Свет · расстояние', 3, 30, .1, 10],
  beam: ['Свет · угол луча, °', 5, 85, 1, 45], softness: ['Свет · мягкость', 0, 1, .01, .75],
  targetX: ['Свет · цель X', -5, 5, .05, 0], targetY: ['Свет · цель Y', -5, 5, .05, 0], targetZ: ['Свет · цель Z', -5, 5, .05, 0],
} as const;
export type Property = keyof typeof properties;
export type Values = Partial<Record<Property, number>>;
export interface Keyframe { at: number; values: Values }
export interface AnimationClip { id: string; name: string; duration: number; easing: 'linear' | 'smooth' | 'curve'; frames: Keyframe[]; path?: MotionPath; spin?: Spin; timing?: BezierTiming }
export interface Anchor { id: string; name: string; selector: string; endSelector?: string; startViewport?: number; endViewport?: number; pin?: boolean }
export interface Binding { id: string; clipId: string; targetId: string; driver: 'event' | 'progress' | 'scroll' | 'enter'; source: string; start: number; end: number; enabled: boolean; fromCurrent?: boolean }
export interface SceneProject { version: 1; objects: Record<string, Values>; clips: AnimationClip[]; anchors: Anchor[]; bindings: Binding[] }
export const emptyProject = (): SceneProject => ({ version: 1, objects: {}, clips: [], anchors: [], bindings: [] });
export const uid = () => globalThis.crypto.randomUUID();
export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function sampleClip(clip: AnimationClip, progress: number): Values {
  const p = clamp(progress), values: Values = {};
  const channels = new Set(clip.frames.flatMap(frame => Object.keys(frame.values) as Property[]));
  for (const channel of channels) {
    const frames = clip.frames.filter(frame => frame.values[channel] !== undefined);
    let index = frames.findIndex(frame => frame.at >= p);
    if (index < 0) index = frames.length - 1;
    const b = frames[index], a = frames[Math.max(0, index - 1)];
    const local = a === b ? 1 : clamp((p - a.at) / (b.at - a.at));
    const t = clip.timing ? cubicBezierEase(clip.timing, local) : local;
    const start = a.values[channel]!, end = b.values[channel]!;
    if (['visible', 'extraLight', 'filamentLighting'].includes(channel)) { values[channel] = local < 1 ? start : end; continue; }
    let value: number;
    if (clip.easing === 'curve' && ['x', 'y', 'z'].includes(channel)) {
      const before = frames[Math.max(0, index - 2)].values[channel]!;
      const after = frames[Math.min(frames.length - 1, index + 1)].values[channel]!;
      value = .5 * ((2 * start) + (-before + end) * t + (2 * before - 5 * start + 4 * end - after) * t * t + (-before + 3 * start - 3 * end + after) * t * t * t);
    } else {
      const eased = !clip.timing && clip.easing === 'smooth' ? t * t * (3 - 2 * t) : t;
      value = start + (end - start) * eased;
    }
    values[channel] = clamp(value, properties[channel][1], properties[channel][2]);
  }
  const motionProgress = clip.timing ? cubicBezierEase(clip.timing, p) : clip.easing === 'smooth' ? p * p * (3 - 2 * p) : p;
  if (clip.path) {
    const [x, y, z] = samplePath(clip.path, motionProgress);
    Object.assign(values, { x, y, z });
  }
  if (clip.spin) values[`r${clip.spin.axis}`] = clip.spin.startAngle + clip.spin.turns * 360 * motionProgress;
  return values;
}

/** Strict import boundary: no executable code, finite bounded values and referential integrity. */
export function parseProject(json: string): SceneProject {
  if (json.length > 2_000_000) throw new Error('Проект слишком большой (максимум 2 МБ).');
  const data = JSON.parse(json);
  const fail = () => { throw new Error('Некорректный проект анимаций. Проверьте формат, диапазоны и связи.'); };
  const obj = (v: unknown) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const str = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 300 && !['__proto__', 'constructor', 'prototype'].includes(v);
  const num = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
  const values = (v: unknown) => obj(v) && Object.entries(v as Values).every(([key, value]) => Object.hasOwn(properties, key) && num(value, properties[key as Property][1], properties[key as Property][2]));
  const list = (v: unknown) => Array.isArray(v) && v.length <= 500;
  if (!obj(data) || data.version !== 1 || !obj(data.objects) || Object.keys(data.objects).length > 1000 || !Object.entries(data.objects).every(([id, v]) => str(id) && values(v)) || !list(data.clips) || !list(data.anchors) || !list(data.bindings)) fail();
  const unique = (items: { id: string }[]) => new Set(items.map(item => item.id)).size === items.length;
  for (const clip of data.clips) {
    if (!obj(clip) || !str(clip.id) || !str(clip.name) || !num(clip.duration, 16, 600000) || !['linear', 'smooth', 'curve'].includes(clip.easing) || !Array.isArray(clip.frames) || clip.frames.length < 2 || clip.frames.length > 100) fail();
    if ((clip.path !== undefined && !validMotion(clip.path)) || (clip.spin !== undefined && !validSpin(clip.spin)) || (clip.timing !== undefined && !validTiming(clip.timing))) fail();
    if (clip.frames[0]?.at !== 0 || clip.frames.at(-1)?.at !== 1) fail();
    clip.frames.forEach((frame: Keyframe, index: number) => { if (!obj(frame) || !num(frame.at, 0, 1) || (index > 0 && frame.at <= clip.frames[index - 1].at) || !values(frame.values)) fail(); });
  }
  for (const anchor of data.anchors) {
    if (!obj(anchor) || !str(anchor.id) || !str(anchor.name) || !str(anchor.selector)) fail();
    if ((anchor.endSelector !== undefined && !str(anchor.endSelector)) || (anchor.startViewport !== undefined && !num(anchor.startViewport, 0, 1)) || (anchor.endViewport !== undefined && !num(anchor.endViewport, 0, 1)) || (anchor.pin !== undefined && typeof anchor.pin !== 'boolean') || (anchor.pin && !anchor.endSelector)) fail();
  }
  for (const binding of data.bindings) {
    if (!obj(binding) || (binding.fromCurrent !== undefined && typeof binding.fromCurrent !== 'boolean') || !str(binding.id) || !str(binding.targetId) || !str(binding.source) || typeof binding.enabled !== 'boolean' || !['event', 'progress', 'scroll', 'enter'].includes(binding.driver) || !num(binding.start, 0, 1) || !num(binding.end, 0, 1) || binding.start >= binding.end || !data.clips.some((clip: AnimationClip) => clip.id === binding.clipId)) fail();
    if (['scroll', 'enter'].includes(binding.driver) && !data.anchors.some((anchor: Anchor) => anchor.id === binding.source)) fail();
  }
  if (!unique(data.clips) || !unique(data.anchors) || !unique(data.bindings)) fail();
  return data;
}

export class AnimationPlayer {
  project = emptyProject();
  private starts = new Map<string, { time: number; order: number; from?: Values }>();
  private lastValues: Record<string, Values> = {};
  private progress = new Map<string, number>();
  private entered = new Set<string>();
  private order = 0;
  preview: { clipId: string; targetId: string; progress: number } | null = null;
  setProject(project: SceneProject) {
    this.project = project;
    this.starts.clear(); this.entered.clear(); this.preview = null; this.lastValues = {};
  }
  emit(name: string, now: number) {
    for (const binding of this.project.bindings) if (binding.enabled && binding.driver === 'event' && binding.source === name) this.start(binding, now);
  }
  private start(binding: Binding, now: number) {
    const clip = this.project.clips.find(clip => clip.id === binding.clipId)!;
    const from = binding.fromCurrent && !clip.path && !clip.spin ? Object.fromEntries(Object.keys(sampleClip(clip, 0)).map(key => [key, this.lastValues[binding.targetId]?.[key as Property] ?? this.project.objects[binding.targetId]?.[key as Property] ?? (['x', 'y', 'z', 'rx', 'ry', 'rz', 'sx', 'sy', 'sz'].includes(key) ? properties[key as Property][4] : sampleClip(clip, 0)[key as Property])])) : undefined;
    this.starts.set(binding.id, { time: now, order: ++this.order, from });
  }
  setProgress(name: string, value: number) { if (Number.isFinite(value)) this.progress.set(name, clamp(value)); }
  evaluate(now: number, anchors: Record<string, number> = {}, reduced = false): Record<string, Values> {
    const result: Record<string, Values> = Object.fromEntries(Object.entries(this.project.objects).map(([id, values]) => [id, { ...values }]));
    const active: { binding: Binding; progress: number; order: number }[] = [];
    for (const binding of this.project.bindings) {
      if (!binding.enabled) continue;
      const clip = this.project.clips.find(clip => clip.id === binding.clipId)!;
      const anchor = anchors[binding.source];
      if (binding.driver === 'enter') {
        const inside = anchor !== undefined && anchor > binding.start && anchor < binding.end;
        if (inside && !this.entered.has(binding.id)) this.start(binding, now);
        if (inside) this.entered.add(binding.id); else this.entered.delete(binding.id);
      }
      if (binding.driver === 'event' || binding.driver === 'enter') {
        const start = this.starts.get(binding.id);
        if (start) active.push({ binding, progress: reduced ? 1 : clamp((now - start.time) / clip.duration), order: start.order });
      } else {
        const input = binding.driver === 'scroll' ? anchor : this.progress.get(binding.source);
        if (binding.driver === 'scroll' && input !== undefined && input < binding.start) continue;
        if (input !== undefined) active.push({ binding, progress: clamp((input - binding.start) / (binding.end - binding.start)), order: 0 });
      }
    }
    for (const { binding, progress } of active.sort((a, b) => a.order - b.order)) {
      const clip = this.project.clips.find(clip => clip.id === binding.clipId)!;
      const from = this.starts.get(binding.id)?.from;
      const playback = from ? { ...clip, frames: [{ ...clip.frames[0], values: from }, ...clip.frames.slice(1)] } : clip;
      result[binding.targetId] = { ...result[binding.targetId], ...sampleClip(playback, progress) };
    }
    this.lastValues = { ...result };
    if (this.preview) {
      const clip = this.project.clips.find(clip => clip.id === this.preview!.clipId);
      if (clip) result[this.preview.targetId] = { ...result[this.preview.targetId], ...sampleClip(clip, this.preview.progress) };
    }
    return result;
  }
  isRunning(now: number) {
    return this.project.bindings.some(binding => {
      const start = this.starts.get(binding.id), clip = this.project.clips.find(clip => clip.id === binding.clipId);
      return start && clip && now < start.time + clip.duration;
    });
  }
}
