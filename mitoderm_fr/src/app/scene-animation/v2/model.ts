import { emptyProject, parseProject, properties, sampleClip, uid, clamp, type AnimationClip, type Property, type Values, type SceneProject } from '../model';
import { BUILTIN_PRESETS } from '../presets';

export interface Waypoint { id: string; name: string; selector: string; edge: 'start' | 'end'; viewport: number; autoplay?: boolean }
export interface Track {
  targetId: string; name: string; enabled: boolean; pin: boolean;
  driver: 'scroll' | 'event' | 'progress' | 'enter'; source: string;
  /** Each saved clip belongs to the interval starting at this anchor ID. */
  steps: Record<string, AnimationClip>;
}
export interface TimelineProject { version: 2; objects: Record<string, Values>; anchors: Waypoint[]; tracks: Track[]; presets: AnimationClip[] }
export const PRESETS_KEY = 'mitoderm:animation-presets:v2';
export const zoomSpin: AnimationClip = { id: 'zoom-spin-360', name: 'Приближение и поворот 360°', duration: 1800, easing: 'smooth', frames: [{ at: 0, values: { z: 0 } }, { at: 1, values: { z: 2 } }], spin: { axis: 'y', startAngle: 0, turns: 1 } };
export function initialTimeline(initial?: SceneProject): TimelineProject {
  const range = initial?.anchors.find(anchor => anchor.endSelector) ?? BUILTIN_PRESETS[0].project.anchors[0];
  return { version: 2, objects: structuredClone(initial?.objects ?? {}), anchors: [
    { id: 'header', name: 'Header', selector: range.selector, edge: 'start', viewport: range.startViewport ?? 0 },
    { id: 'footer', name: 'Footer', selector: range.endSelector!, edge: 'start', viewport: range.endViewport ?? 1 },
  ], tracks: [], presets: [...BUILTIN_PRESETS.flatMap(preset => preset.project.clips).map(clip => structuredClone(clip)), structuredClone(zoomSpin)] };
}
export function newTrack(targetId: string): Track { return { targetId, name: 'Путь объекта', driver: 'scroll', source: 'invitation:open', enabled: true, pin: false, steps: {} }; }
export function putTrack(project: TimelineProject, track: Track): TimelineProject {
  return { ...project, tracks: [...project.tracks.filter(item => item.targetId !== track.targetId), track] };
}
/** Assigned snapshots retain their preset id, including in older scene files. */
export function savePreset(project: TimelineProject, clip: AnimationClip): TimelineProject {
  const saved = validateClip(clip);
  const exists = project.presets.some(preset => preset.id === saved.id);
  return { ...project,
    presets: exists ? project.presets.map(preset => preset.id === saved.id ? saved : preset) : [...project.presets, saved],
    tracks: project.tracks.map(track => ({ ...track, steps: Object.fromEntries(Object.entries(track.steps).map(([anchor, assigned]) => [anchor, assigned.id === saved.id ? saved : assigned])) })),
  };
}
export function deletePreset(project: TimelineProject, id: string): TimelineProject {
  return { ...project, presets: project.presets.filter(preset => preset.id !== id),
    tracks: project.tracks.map(track => ({ ...track, steps: Object.fromEntries(Object.entries(track.steps).filter(([, assigned]) => assigned.id !== id)) })),
  };
}
/** Keep only intervals whose two endpoints survived unchanged; split/new intervals are empty. */
export function withAnchors(project: TimelineProject, anchors: Waypoint[]): TimelineProject {
  const previousEnds = new Map(project.anchors.slice(0, -1).map((anchor, index) => [anchor.id, project.anchors[index + 1].id]));
  const unchanged = new Set(anchors.slice(0, -1).filter((anchor, index) => previousEnds.get(anchor.id) === anchors[index + 1].id).map(anchor => anchor.id));
  return { ...project, anchors, tracks: project.tracks.map(track => ({ ...track, steps: Object.fromEntries(Object.entries(track.steps).filter(([id]) => unchanged.has(id))) })) };
}
export function validateClip(clip: AnimationClip): AnimationClip {
  if (!clip.name.trim()) throw new Error('Дайте анимации имя перед сохранением.');
  return parseProject(JSON.stringify({ ...emptyProject(), clips: [{ ...clip, name: clip.name.trim() }] })).clips[0];
}
export function parseTimeline(json: string): TimelineProject {
  if (json.length > 2_000_000) throw new Error('Проект превышает 2 МБ.');
  const p = JSON.parse(json);
  const fail = () => { throw new Error('Некорректный проект v2: проверьте якоря, шаги и уникальность объектов.'); };
  const str = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 300 && !['__proto__', 'constructor', 'prototype'].includes(v);
  const list = (v: unknown) => Array.isArray(v) && v.length <= 500;
  if (!p || p.version !== 2 || !list(p.anchors) || !list(p.tracks) || !list(p.presets)) fail();
  parseProject(JSON.stringify({ ...emptyProject(), objects: p.objects, clips: p.presets }));
  p.presets.forEach(validateClip);
  if (new Set(p.anchors.map((a: Waypoint) => a?.id)).size !== p.anchors.length || new Set(p.tracks.map((t: Track) => t?.targetId)).size !== p.tracks.length) fail();
  for (const a of p.anchors) if (!a || !str(a.id) || !str(a.name) || typeof a.selector !== 'string' || a.selector.length > 300 || !['start', 'end'].includes(a.edge) || !Number.isFinite(a.viewport) || a.viewport < 0 || a.viewport > 1 || (a.autoplay !== undefined && typeof a.autoplay !== 'boolean')) fail();
  const starts = new Set(p.anchors.slice(0, -1).map((a: Waypoint) => a.id));
  for (const t of p.tracks) {
    if (!t || !str(t.targetId) || !str(t.name) || !str(t.source) || !['scroll', 'progress', 'event', 'enter'].includes(t.driver) || typeof t.enabled !== 'boolean' || typeof t.pin !== 'boolean' || !t.steps || typeof t.steps !== 'object' || Array.isArray(t.steps)) fail();
    for (const [id, clip] of Object.entries(t.steps)) { if (!starts.has(id)) fail(); validateClip(clip as AnimationClip); }
  }
  return p;
}

const isScale = (key: Property) => ['sx', 'sy', 'sz'].includes(key);
/** Rebase a reusable clip, including its exact path/spin, without resampling the curve. */
export function rebaseClip(clip: AnimationClip, base: Values): AnimationClip {
  const origin = sampleClip(clip, 0);
  const value = (key: Property, v: number) => {
    const start = base[key] ?? properties[key][4], from = origin[key] ?? properties[key][4];
    return isScale(key) ? start * v / Math.max(.01, from) : start + v - from;
  };
  const result = structuredClone(clip);
  result.frames = clip.frames.map(frame => ({ ...frame, values: Object.fromEntries(Object.entries(frame.values).map(([key, v]) => [key, value(key as Property, v!)])) }));
  // Missing initial channel keys must still represent the inherited boundary.
  result.frames[0].values = { ...result.frames[0].values, ...Object.fromEntries(Object.keys(origin).map(key => [key, base[key as Property] ?? properties[key as Property][4]])) };
  if (result.path) {
    const delta = (['x', 'y', 'z'] as const).map(key => (base[key] ?? 0) - (origin[key] ?? 0));
    if (result.path.type === 'orbit') result.path.center = result.path.center.map((v, i) => v + delta[i]) as [number, number, number];
    else result.path.nodes = result.path.nodes.map(node => ({ ...node, point: node.point.map((v, i) => v + delta[i]) as [number, number, number] }));
  }
  if (result.spin) result.spin.startAngle = base[`r${result.spin.axis}`] ?? 0;
  return result;
}
export function trackBase(track: Track, base: Values = {}): Values {
  const channels = new Set(Object.values(track.steps).flatMap(clip => Object.keys(sampleClip(clip, 0)) as Property[]));
  return { ...Object.fromEntries([...channels].map(key => [key, base[key] ?? properties[key][4]])), ...base };
}
export function stepStart(track: Track, anchors: Waypoint[], index: number, base: Values = {}): Values {
  let values = trackBase(track, base);
  for (let i = 0; i < index; i++) {
    const clip = track.steps[anchors[i].id];
    if (clip) values = sampleStep(clip, values, 1);
  }
  return values;
}
export function sampleStep(clip: AnimationClip, base: Values, progress: number): Values {
  const origin = sampleClip(clip, 0), sampled = sampleClip(clip, progress), next = { ...base };
  for (const [channel, v] of Object.entries(sampled)) {
    const key = channel as Property, start = base[key] ?? properties[key][4], from = origin[key] ?? properties[key][4];
    next[key] = isScale(key) ? start * v! / Math.max(.01, from) : start + v! - from;
    if (!['x', 'y', 'z', 'rx', 'ry', 'rz'].includes(key)) next[key] = clamp(next[key]!, properties[key][1], properties[key][2]);
  }
  return next;
}
export function sampleTrack(track: Track, anchors: Waypoint[], index: number, progress: number, base: Values = {}): Values {
  const start = stepStart(track, anchors, index, base), clip = track.steps[anchors[index]?.id];
  return clip ? sampleStep(clip, start, progress) : start;
}
export function timePosition(track: Track, anchors: Waypoint[], progress: number) {
  const durations = anchors.slice(0, -1).map(a => track.steps[a.id]?.duration ?? 1000);
  let time = clamp(progress) * durations.reduce((sum, duration) => sum + duration, 0);
  for (let index = 0; index < durations.length; index++) {
    if (time <= durations[index] || index === durations.length - 1) return { index, progress: clamp(time / durations[index]) };
    time -= durations[index];
  }
  return { index: 0, progress: 0 };
}
export function newClip(base: Values = {}): AnimationClip {
  return { id: uid(), name: '', duration: 1200, easing: 'smooth', frames: [{ at: 0, values: { x: 0, y: 0, z: 0, ...base } }, { at: 1, values: { x: 0, y: 0, z: 0, ...base } }] };
}
