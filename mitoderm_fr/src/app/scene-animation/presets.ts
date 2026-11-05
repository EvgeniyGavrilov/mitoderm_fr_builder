import invitation from './presets/invitation-to-footer.json';
import { emptyProject, parseProject, uid, type AnimationClip, type SceneProject } from './model';

export interface AnimationPreset { id: string; name: string; description: string; targetId: string; project: SceneProject }
export const PRESET_STORAGE_KEY = 'mitoderm:animation-presets:v1';
export const BUILTIN_PRESETS: AnimationPreset[] = [{ ...invitation, project: parseProject(JSON.stringify(invitation.project)) }];
export function parsePresets(json: string): AnimationPreset[] {
  if (json.length > 2_000_000) throw new Error('Библиотека превышает 2 МБ.');
  const data = JSON.parse(json);
  if (data?.version !== 1 || !Array.isArray(data.presets) || data.presets.length > 200) throw new Error('Некорректная библиотека пресетов.');
  const string = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 300;
  const presets = data.presets.map((preset: AnimationPreset) => {
    if (!preset || !string(preset.id) || !string(preset.name) || !string(preset.targetId) || typeof preset.description !== 'string' || preset.description.length > 1000) throw new Error('Некорректный пресет.');
    const project = parseProject(JSON.stringify(preset.project));
    if (Object.keys(project.objects).length) throw new Error('Пресет должен содержать анимации и привязки, без статических настроек сцены.');
    if (!project.clips.length) throw new Error('В пресете должна быть анимация.');
    return { id: preset.id, name: preset.name, description: preset.description, targetId: preset.targetId, project };
  });
  if (new Set(presets.map((p: AnimationPreset) => p.id)).size !== presets.length) throw new Error('Повторяющиеся ID пресетов.');
  return presets;
}
export function serializePresets(presets: AnimationPreset[]) {
  const json = JSON.stringify({ version: 1, presets }, null, 2);
  parsePresets(json);
  return json;
}
/** Copy all IDs and references; source presets and existing project stay independent. */
export function instantiatePreset(project: SceneProject, preset: AnimationPreset, targetId: string): SceneProject {
  const source = structuredClone(preset.project);
  const clips = new Map(source.clips.map(clip => [clip.id, uid()]));
  const anchors = new Map(source.anchors.map(anchor => [anchor.id, uid()]));
  return parseProject(JSON.stringify({
    ...project,
    clips: [...project.clips, ...source.clips.map(clip => ({ ...clip, id: clips.get(clip.id) }))],
    anchors: [...project.anchors, ...source.anchors.map(anchor => ({ ...anchor, id: anchors.get(anchor.id) }))],
    bindings: [...project.bindings, ...source.bindings.map(binding => ({ ...binding, id: uid(), clipId: clips.get(binding.clipId), targetId: binding.targetId === preset.targetId ? targetId : binding.targetId, source: ['scroll', 'enter'].includes(binding.driver) ? anchors.get(binding.source) : binding.source }))],
  }));
}
export function capturePreset(project: SceneProject, clip: AnimationClip, targetId: string): AnimationPreset {
  const bindings = project.bindings.filter(binding => binding.clipId === clip.id && binding.targetId === targetId);
  const anchors = project.anchors.filter(anchor => bindings.some(binding => ['scroll', 'enter'].includes(binding.driver) && binding.source === anchor.id));
  return { id: uid(), name: clip.name, description: 'Мой пресет: анимация и её привязки для выбранного объекта.', targetId, project: parseProject(JSON.stringify({ ...emptyProject(), clips: [clip], bindings, anchors })) };
}
/** Seed newly shipped content once without overwriting the user's own values. */
export function mergeInitialProject(saved: SceneProject, initial: SceneProject): SceneProject {
  return parseProject(JSON.stringify({ ...saved,
    clips: [...saved.clips, ...initial.clips.filter(clip => !saved.clips.some(item => item.id === clip.id))],
    anchors: [...saved.anchors, ...initial.anchors.filter(anchor => !saved.anchors.some(item => item.id === anchor.id))],
    bindings: [...saved.bindings, ...initial.bindings.filter(binding => !saved.bindings.some(item => item.id === binding.id))],
  }));
}

/** Update the requested start point in existing copies without resetting motion or the footer. */
export function migrateHeaderStart(project: SceneProject): SceneProject {
  const initial = BUILTIN_PRESETS[0].project.anchors[0];
  const previousSelector = '[data-scene-page="product/exocell-mask"] [data-scene-anchor="specialists-invitation"]';
  return { ...project, anchors: project.anchors.map(anchor =>
    anchor.id === initial.id || anchor.selector === previousSelector
      ? { ...anchor, name: initial.name, selector: initial.selector, startViewport: 0 }
      : anchor,
  ) };
}
