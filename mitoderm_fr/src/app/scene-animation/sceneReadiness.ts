import { useSyncExternalStore } from 'react';

export interface SceneReadinessSource { componentId: string; version: string; instanceId?: string }
const scenes = new Map<symbol, { key: string; ready: boolean }>();
const listeners = new Set<() => void>();
const keyOf = (source: SceneReadinessSource) => JSON.stringify([source.componentId, source.version, source.instanceId ?? '']);
const emit = () => listeners.forEach(listener => listener());
export function subscribeSceneReadiness(listener: () => void) {
  listeners.add(listener); return () => { listeners.delete(listener); };
}
export function readSceneReady(source: SceneReadinessSource): boolean {
  const matches = [...scenes.values()].filter(scene => scene.key === keyOf(source));
  return matches.length > 0 && matches.every(scene => scene.ready);
}
/** Each mounted canvas owns a lease; an old cleanup cannot remove a newer mount. */
export function registerSceneReadiness(source: SceneReadinessSource) {
  const owner = Symbol(), entry = { key: keyOf(source), ready: false };
  scenes.set(owner, entry); emit();
  return {
    setReady(ready: boolean) {
      if (!scenes.has(owner) || entry.ready === ready) return;
      entry.ready = ready; emit();
    },
    dispose() { if (scenes.delete(owner)) emit(); },
  };
}
/** Missing dependency means an ordinary page; configured but unmounted scenes are not ready. */
export function useSceneReady(source?: SceneReadinessSource): boolean {
  return useSyncExternalStore(subscribeSceneReadiness,
    () => source ? readSceneReady(source) : true, () => !source);
}
