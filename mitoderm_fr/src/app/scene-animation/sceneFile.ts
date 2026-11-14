import { emptyProject } from './model';
import { editorFetch } from '../auth/api';
import { readSceneDefinition, type SceneRevision } from './sceneDocument';
import type { SceneEditorAPI } from './sceneBridge';
import type { SceneSource } from './objectSchema';
import { TimelinePlayer } from './v2/runtime';

export function sceneSnapshot(api: SceneEditorAPI | undefined, draft: SceneRevision): SceneRevision {
  const objectSettings = Object.fromEntries((api?.objects() ?? []).filter(object => object.fields?.length).map(object => [object.id, api?.readSettings?.(object.id) ?? {}]));
  return { ...draft, ...(api?.video ? { video: api.video() } : {}), objects: api?.addedObjects?.() ?? draft.objects, hierarchy: api?.hierarchy?.() ?? draft.hierarchy,
    cameraViews: api?.cameraViews?.() ?? draft.cameraViews, objectSettings: api ? objectSettings : draft.objectSettings };
}
export function mergeSceneFile(original: unknown, revision: SceneRevision): unknown {
  if ((original as { version?: number })?.version === 1) {
    const old = original as { activeRevision: string; revisions: SceneRevision[] };
    return { ...old, revisions: old.revisions.map(item => item.id === old.activeRevision ? { ...item, ...revision, id: item.id } : item) };
  }
  const { id, name, htmlVersion, htmlFingerprint, ...fields } = revision;
  return { ...(original as object ?? {}), ...fields, version: 2 };
}
export async function saveSceneFile(source: SceneSource, document: unknown, expected: unknown) {
  readSceneDefinition(document);
  const response = await editorFetch('/ui-builder/components/scene', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ componentId: source.componentId, version: source.version, document, expected }) });
  if (!response.ok) throw new Error(response.status === 409 ? 'Файл изменился. Экспортируйте свои правки и обновите страницу перед сохранением.' : `Не удалось сохранить scene.json (${response.status}).`);
  return (await response.json()).document;
}
export function applySceneFile(api: SceneEditorAPI, revision: SceneRevision, source?: SceneSource) {
  if (source) api.setVideoSource?.(source);
  api.setVideo?.(revision.video ?? null);
  for (const object of revision.objects) api.addObject?.(object);
  if (revision.hierarchy) api.restoreHierarchy?.(revision.hierarchy);
  for (const [id, settings] of Object.entries(revision.objectSettings ?? {})) api.writeSettings?.(id, settings);
  for (const [id, view] of Object.entries(revision.cameraViews ?? {})) api.setCameraView?.(id, view);
  api.setHidden?.(revision.hiddenObjects ?? []);
  if (revision.animations) api.configure(revision.animations);
  api.setPlayback?.(revision.timeline && revision.editorVersion !== '1' ? new TimelinePlayer(revision.timeline) : null);
  api.setEnabled(revision.runtimeEnabled ?? true);
}

/** Update saved page playback without replacing the active editing session. */
export function updatePageRuntime(api: SceneEditorAPI | undefined, revision: SceneRevision) {
  api?.setPageRuntime?.({ project: revision.animations ?? emptyProject(),
    playback: revision.timeline && revision.editorVersion !== '1' ? new TimelinePlayer(revision.timeline) : null,
    enabled: revision.runtimeEnabled ?? true, cameraViews: revision.cameraViews ?? {}, hidden: revision.hiddenObjects ?? [] });
}
