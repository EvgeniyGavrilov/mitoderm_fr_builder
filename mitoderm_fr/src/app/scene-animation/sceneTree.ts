import type { SceneObjectInfo } from './sceneBridge';

export function isSceneDescendant(id: string, ancestor: string, objects: SceneObjectInfo[]) {
  const byId = new Map(objects.map(item => [item.id, item]));
  const first = byId.get(id);
  // Older integrations without parent metadata still expose path-based ids.
  if (first?.parentId === undefined) return id.startsWith(`${ancestor}/`);
  let parent = first.parentId; const visited = new Set<string>();
  while (parent) {
    if (parent === ancestor) return true;
    if (visited.has(parent)) return false;
    visited.add(parent); parent = byId.get(parent)?.parentId;
  }
  return false;
}
