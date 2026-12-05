import { lazy, Suspense, useMemo, type ReactNode } from 'react';
import { readSceneDefinition } from './sceneDocument';
import type { SceneSource } from './objectSchema';

const SceneCanvas = lazy(() => import('./SceneCanvas').then(module => ({ default: module.SceneCanvas })));

/** Explicit opt-in: only a component that renders this canvas gets scene tools. */
export function ComponentScene({ document, source, instanceId = '', fallback, height = 480, onReadyChange }: { document: unknown; source: SceneSource; instanceId?: string; fallback?: ReactNode; height?: string | number; onReadyChange?(ready: boolean): void }) {
  const scene = useMemo(() => {
    try { return { revision: readSceneDefinition(document) }; }
    catch (error) { return { error: error instanceof Error ? error.message : 'Не удалось загрузить сцену.' }; }
  }, [document]);
  if (!scene.revision) return <p role="alert">{scene.error}</p>;
  return <Suspense fallback={<p>Загрузка 3D-сцены…</p>}><SceneCanvas document={document} revision={scene.revision} source={source} instanceId={instanceId} fallback={fallback} height={height} onReadyChange={onReadyChange} /></Suspense>;
}
