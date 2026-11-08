import type { SceneSource } from './objectSchema';
import { readSceneDefinition } from './sceneDocument';
import { mergeSceneFile } from './sceneFile';
import { parseSceneObjects } from './sceneObjects';
import { parseHierarchyState } from './hierarchyModel';
import { parseProject } from './model';
import { parseTimeline } from './v2/model';

export interface LegacyDraft { key: string; value: string }
// Historical rename used solely for this one-time transfer, never as a runtime storage key.
const previousNames: Record<string, string[]> = { TestAnimationComponent: ['component_f7463feebfa84cc1cf919e11b6536203'] };
const suffixes = ['', ':v2', ':assets', ':scene-structure', ':camera-views', ':hidden-objects', ':editor-version'];
export function collectLegacyDrafts(storage: Storage, source: SceneSource, storageKey: string): LegacyDraft[] {
  const names = [source.componentId, ...(previousNames[source.componentId] ?? [])];
  const prefixes = names.map(name => `mitoderm:scene:${name}:${source.version}:`);
  const bases = new Set([...(storageKey ? [storageKey] : []), ...names.map(name => `mitoderm:${name}:${source.version}:animations`)]);
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)!;
    if (!prefixes.some(prefix => key.startsWith(prefix))) continue;
    if (key.endsWith(':')) bases.add(key);
    for (const suffix of suffixes.slice(1)) if (key.endsWith(suffix)) bases.add(key.slice(0, -suffix.length));
  }
  const drafts: LegacyDraft[] = [];
  for (const base of bases) for (const suffix of suffixes) {
    const key = base + suffix, value = storage.getItem(key);
    if (value !== null) drafts.push({ key, value });
  }
  return drafts;
}
export function migrateLegacyDrafts(document: unknown, drafts: LegacyDraft[], preferredKey: string): unknown {
  const revision = readSceneDefinition(document);
  const root = document as Record<string, unknown>;
  // Existing file contents win. Preserve conflicting/deleted legacy objects in an archive
  // rather than resurrecting them on the canvas.
  let next = revision;
  if (!revision.objects.length && !revision.timeline) {
    const groups = new Map<string, Record<string, unknown>>();
    for (const { key, value } of drafts) {
      const suffix = suffixes.slice(1).find(s => key.endsWith(s)) ?? '';
      const base = suffix ? key.slice(0, -suffix.length) : key;
      const group = groups.get(base) ?? {}; groups.set(base, group);
      try { group[suffix] = JSON.parse(value); } catch { /* Keep malformed data in the archive. */ }
    }
    const group = groups.get(preferredKey) ?? [...groups.values()][0];
    if (group) {
      try {
        const structure = group[':scene-structure'] as { objects?: unknown; hierarchy?: unknown } | undefined;
        const candidate = { ...revision,
          objects: structure?.objects ? parseSceneObjects(structure.objects) : group[':assets'] ? parseSceneObjects(group[':assets']) : revision.objects,
          hierarchy: structure?.hierarchy ? parseHierarchyState(structure.hierarchy) : revision.hierarchy,
          animations: group[''] ? parseProject(JSON.stringify(group[''])) : revision.animations,
          timeline: group[':v2'] ? parseTimeline(JSON.stringify(group[':v2'])) : revision.timeline,
          editorVersion: group[':editor-version'] === 1 ? '1' : group[':editor-version'] === 2 ? '2' : revision.editorVersion,
          cameraViews: group[':camera-views'] ?? revision.cameraViews,
          hiddenObjects: group[':hidden-objects'] ?? revision.hiddenObjects };
        next = readSceneDefinition({ ...candidate, version: 2 });
      } catch { /* Archive the original bytes; invalid drafts never replace a valid scene. */ }
    }
  }
  const previous = Array.isArray(root.legacyDrafts) ? root.legacyDrafts as LegacyDraft[] : [];
  return { ...mergeSceneFile(document, next) as object, legacyDrafts: [...previous, ...drafts.filter(d => !previous.some(p => p.key === d.key && p.value === d.value))] };
}
export function clearMigratedDrafts(storage: Storage, drafts: LegacyDraft[]) {
  for (const draft of drafts) if (storage.getItem(draft.key) === draft.value) storage.removeItem(draft.key);
}
