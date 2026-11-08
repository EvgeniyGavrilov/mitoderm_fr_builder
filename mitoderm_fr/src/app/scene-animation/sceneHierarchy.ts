import * as THREE from 'three';
import { parseHierarchyState, type SceneHierarchyState } from './hierarchyModel';
export type { SceneHierarchyState } from './hierarchyModel';
type Entry = { object: THREE.Object3D; info: { id: string; parentId?: string | null; group?: boolean } };

/** Compensation frames preserve the local coordinates used by procedural scene code. */
export function createSceneHierarchy(scene: THREE.Scene, lookup: () => Map<string, Entry>) {
  const frames = new WeakSet<THREE.Object3D>();
  const moved = new Map<string, { object: THREE.Object3D; frame: THREE.Group; parentId: string | null; originalParent: THREE.Object3D; originalIndex: number }>();
  function move(id: string, parentId: string | null, matrix?: number[]) {
    const entries = lookup(), entry = entries.get(id), parent = parentId === null ? scene : entries.get(parentId)?.object;
    if (!entry || !parent) throw new Error('Выберите существующий объект.');
    for (let node: THREE.Object3D | null = parent; node; node = node.parent) if (node === entry.object) throw new Error('Нельзя переместить группу внутрь себя или своего потомка.');
    const object = entry.object, before = object.parent;
    if (!before) throw new Error('Объект не подключён к сцене.');
    parent.updateWorldMatrix(true, false); before.updateWorldMatrix(true, false);
    if (!matrix && Math.abs(parent.matrixWorld.determinant()) < 1e-12) throw new Error('Нельзя переместить в группу с нулевым масштабом.');
    const previous = moved.get(id), originalIndex = before.children.indexOf(object), frame = new THREE.Group(); frames.add(frame);
    frame.name = 'scene-editor-coordinate-frame'; frame.matrixAutoUpdate = false;
    if (matrix) frame.matrix.fromArray(matrix);
    else frame.matrix.copy(parent.matrixWorld).invert().multiply(before.matrixWorld);
    parent.add(frame); frame.add(object); previous?.frame.removeFromParent();
    moved.set(id, { object, frame, parentId, originalParent: previous?.originalParent ?? before, originalIndex: previous?.originalIndex ?? originalIndex });
    object.updateWorldMatrix(true, true);
  }
  function snapshot(): SceneHierarchyState {
    return { version: 1, placements: [...moved].map(([id, entry]) => ({ id, parentId: entry.parentId, matrix: entry.frame.matrix.toArray() })) };
  }
  function load(input: SceneHierarchyState) {
    input = parseHierarchyState(input);
    const entries = lookup(), targets = new Map<string, string | null>();
    for (const item of input.placements) {
      if (!entries.has(item.id) || (item.parentId !== null && !entries.has(item.parentId))) throw new Error('Некорректная структура групп.');
      targets.set(item.id, item.parentId);
    }
    const parents = new Map([...entries].map(([id, entry]) => [id, targets.has(id) ? targets.get(id)! : entry.info.parentId ?? null]));
    for (const id of parents.keys()) {
      const seen = new Set<string>(); let node: string | null = id;
      while (node !== null) { if (seen.has(node)) throw new Error('Группы не могут содержать циклы.'); seen.add(node); node = parents.get(node) ?? null; }
    }
    // Detach all affected objects first, so reversing an existing relationship is safe.
    for (const item of input.placements) move(item.id, null);
    const pending = [...input.placements];
    while (pending.length) {
      const index = pending.findIndex(item => !pending.some(other => other.id === item.parentId));
      const [item] = pending.splice(index, 1); move(item.id, item.parentId, item.matrix);
    }
  }
  return {
    move, snapshot, load, isFrame: (object: THREE.Object3D) => frames.has(object), objects: () => [...moved.values()].map(item => item.object),
    forget(id: string) { const item = moved.get(id); item?.frame.removeFromParent(); moved.delete(id); },
    dispose() {
      for (const item of moved.values()) item.originalParent.add(item.object);
      for (const item of [...moved.values()].sort((a, b) => a.originalIndex - b.originalIndex)) {
        const siblings = item.originalParent.children, index = siblings.indexOf(item.object);
        siblings.splice(index, 1); siblings.splice(Math.max(0, item.originalIndex), 0, item.object); item.frame.removeFromParent();
      }
      moved.clear();
    },
  };
}
