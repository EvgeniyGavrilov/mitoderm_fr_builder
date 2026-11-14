import { parseVideo, type SceneVideo } from './video/model';
import { parsePresets, serializePresets, type AnimationPreset } from './presets';
import { validateCameraView, type CameraView } from './cameraView';
import { parseTimeline, type TimelineProject } from './v2/model';
import type { ObjectSettings } from './objectSchema';
import { parseSceneObjects, type SceneObjectDefinition } from './sceneObjects';
import { parseProject, type SceneProject } from './model';
import { parseHierarchyState, type SceneHierarchyState } from './hierarchyModel';

export interface SceneRevision {
  id: string;
  name: string;
  htmlVersion: string;
  htmlFingerprint: string;
  objects: SceneObjectDefinition[];
  animations?: SceneProject;
  hierarchy?: SceneHierarchyState;
  cameraViews?: Record<string, CameraView>;
  objectSettings?: Record<string, ObjectSettings>;
  hiddenObjects?: string[];
  presetsV1?: AnimationPreset[];
  timeline?: TimelineProject;
  editorVersion?: '1' | '2';
  runtimeEnabled?: boolean;
  video?: SceneVideo | null;
}
export interface ComponentSceneDocument { version: 1; defaultMode: 'html' | '3d'; activeRevision: string; revisions: SceneRevision[] }
export interface SceneGenerationRequest {
  targetFile: string;
  sceneFile: string;
  reference?: { componentId: string; version: string; sourceFile: string };
  preserveReference: true;
  standaloneComponent: true;
  standard: 'src/app/scene-animation/OBJECT_STANDARD.md';
}
export function parseComponentScene(value: unknown): ComponentSceneDocument {
  const data = value as ComponentSceneDocument;
  if (!data || data.version !== 1 || !['html', '3d'].includes(data.defaultMode) || !Array.isArray(data.revisions) || !data.revisions.length || data.revisions.length > 100) throw new Error('Некорректный документ сцены.');
  const ids = new Set<string>();
  const revisions = data.revisions.map(revision => {
    if (!revision || !/^s[1-9]\d*$/.test(revision.id) || ids.has(revision.id) || typeof revision.name !== 'string' || !revision.name.trim() || revision.name.length > 120 || !/^v[1-9]\d*$/.test(revision.htmlVersion) || typeof revision.htmlFingerprint !== 'string') throw new Error('Некорректная версия 3D-сцены.');
    ids.add(revision.id);
    return { ...revision, ...readSceneExtras(revision), objects: parseSceneObjects(revision.objects), ...(revision.animations ? { animations: parseProject(JSON.stringify(revision.animations)) } : {}), ...(revision.hierarchy ? { hierarchy: parseHierarchyState(revision.hierarchy) } : {}) };
  });
  if (!ids.has(data.activeRevision)) throw new Error('Не найдена активная версия сцены.');
  return { version: 1, defaultMode: data.defaultMode, activeRevision: data.activeRevision, revisions };
}
/** FNV-1a over the exact Component.tsx text; not a security hash. */
export function htmlFingerprint(source: string) {
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) hash = Math.imul(hash ^ source.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0');
}
/** Flat scene files use component versions; legacy revision documents remain readable. */
export function readSceneDefinition(value: unknown): SceneRevision {
  const data = value as { version?: number; objects?: unknown; animations?: SceneProject; hierarchy?: SceneHierarchyState } & Partial<SceneRevision>;
  if (data?.version === 1) {
    const document = parseComponentScene(data);
    return document.revisions.find(item => item.id === document.activeRevision)!;
  }
  if (!data || data.version !== 2) throw new Error('Некорректное описание 3D-сцены.');
  return { ...readSceneExtras(data), id: 'scene', name: '3D-сцена', htmlVersion: 'v1', htmlFingerprint: '', objects: parseSceneObjects(data.objects), ...(data.animations ? { animations: parseProject(JSON.stringify(data.animations)) } : {}), ...(data.hierarchy ? { hierarchy: parseHierarchyState(data.hierarchy) } : {}) };
}
export function sceneGenerationRequest(componentId: string, version: string, reference?: { componentId: string; version: string }): SceneGenerationRequest {
  if (!/^[A-Za-z0-9_]+$/.test(componentId) || !/^v[1-9]\d*$/.test(version)) throw new Error('Выберите компонент и его версию.');
  const directory = `src/app/components/${componentId}/${version}`;
  if (reference && (!/^[A-Za-z0-9_]+$/.test(reference.componentId) || !/^v[1-9]\d*$/.test(reference.version) || reference.componentId === componentId)) throw new Error('HTML-образец должен быть другим компонентом.');
  return { targetFile: `${directory}/Component.tsx`, sceneFile: `${directory}/scene.json`,
    ...(reference ? { reference: { ...reference, sourceFile: `src/app/components/${reference.componentId}/${reference.version}/Component.tsx` } } : {}),
    preserveReference: true, standaloneComponent: true, standard: 'src/app/scene-animation/OBJECT_STANDARD.md' };
}

function readSceneExtras(data: Partial<SceneRevision>) {
  if (data.runtimeEnabled !== undefined && typeof data.runtimeEnabled !== 'boolean') throw new Error('Некорректное состояние воспроизведения.');
  if (data.hiddenObjects && (!Array.isArray(data.hiddenObjects) || data.hiddenObjects.length > 1000 || data.hiddenObjects.some(id => typeof id !== 'string' || id.length > 300))) throw new Error('Некорректная видимость объектов.');
  const cameraViews: Record<string, CameraView> = {};
  for (const [id, view] of Object.entries(data.cameraViews ?? {})) cameraViews[id] = validateCameraView(view);
  const settings = data.objectSettings ?? {};
  if (!settings || Array.isArray(settings) || typeof settings !== 'object') throw new Error('Некорректные свойства объектов.');
  for (const fields of Object.values(settings)) {
    if (!fields || Array.isArray(fields) || typeof fields !== 'object' || Object.values(fields).some(value => !['string', 'number', 'boolean'].includes(typeof value) || (typeof value === 'number' && !Number.isFinite(value)))) throw new Error('Некорректные свойства объектов.');
  }
  return { ...(data.video !== undefined ? { video: data.video === null ? null : parseVideo(data.video) } : {}), ...(data.runtimeEnabled !== undefined ? { runtimeEnabled: data.runtimeEnabled } : {}), ...(data.hiddenObjects ? { hiddenObjects: data.hiddenObjects } : {}), ...(data.cameraViews ? { cameraViews } : {}), ...(data.objectSettings ? { objectSettings: settings } : {}), ...(data.presetsV1 ? { presetsV1: parsePresets(serializePresets(data.presetsV1)) } : {}), ...(data.timeline ? { timeline: parseTimeline(JSON.stringify(data.timeline)) } : {}), ...(data.editorVersion ? { editorVersion: data.editorVersion === '1' ? '1' as const : '2' as const } : {}) };
}
