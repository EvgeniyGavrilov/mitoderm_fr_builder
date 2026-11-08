import { useSceneFile } from './SceneFileContext';
import { useEffect } from 'react';
import { parseSceneObjects } from './sceneObjects';
import type { SceneEditorAPI } from './sceneBridge';
import { parseHierarchyState } from './hierarchyModel';

/** Owned assets are stored separately from animation clips, so both editor versions share them. */
export function useSceneAssets(api: SceneEditorAPI | undefined, storageKey: string) {
  useEffect(() => {
    if (!api?.addObject || !api.addedObjects) return;
    const key = `${storageKey}:scene-structure`;
    try {
      const saved = localStorage.getItem(key);
      const state = saved ? JSON.parse(saved) : null;
      if (state && (state.version !== 1 || !state.hierarchy)) throw new Error('Некорректная структура сцены.');
      const legacy = localStorage.getItem(`${storageKey}:assets`);
      if (state || legacy) {
        const objects = parseSceneObjects(state ? state.objects : JSON.parse(legacy!));
        const hierarchy = state ? parseHierarchyState(state.hierarchy) : null;
        for (const current of api.addedObjects()) api.removeObject?.(current.id);
        for (const object of objects) api.addObject(object);
        if (hierarchy) api.restoreHierarchy?.(hierarchy);
      }
    } catch (error) { console.warn('Не удалось восстановить добавленные 3D-объекты', error); }
    return api.onObjectsChange?.(() => {
      try { localStorage.setItem(key, JSON.stringify({ version: 1, objects: api.addedObjects!(), hierarchy: api.hierarchy?.() ?? { version: 1, placements: [] } })); } catch { /* Export remains available. */ }
    });
  }, [api, storageKey]);
}
export function SceneObjectTools({ api }: { api?: SceneEditorAPI }) {
  const file = useSceneFile();
  if (file) return <>{file.controls}</>;
  if (!api?.addedObjects) return null;
  return <div className="scene-editor__asset-tools">
    <button type="button" onClick={() => {
      const value = { version: 1, objects: api.addedObjects?.() ?? [], hierarchy: api.hierarchy?.() ?? { version: 1, placements: [] } };
      const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'scene-structure.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}>Экспорт структуры</button>
  </div>;
}
