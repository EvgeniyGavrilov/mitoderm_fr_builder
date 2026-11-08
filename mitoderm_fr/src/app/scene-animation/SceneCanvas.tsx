import { applySceneFile } from './sceneFile';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import type { SceneRevision } from './sceneDocument';
import type { SceneSource } from './objectSchema';
import { createSceneBridge, type SceneEditorAPI } from './sceneBridge';
import { SceneEditor } from './SceneEditor';

/** A reusable canvas for generated component scenes; every GPU resource belongs to this mount. */
export function SceneCanvas({ document, revision, source, instanceId = '', fallback, onUnavailable }: { document?: unknown; revision: SceneRevision; source: SceneSource; instanceId?: string; fallback?: ReactNode; onUnavailable?(): void }) {
  const host = useRef<HTMLDivElement>(null);
  const [api, setApi] = useState<SceneEditorAPI>();
  const [launcherHost, setLauncherHost] = useState<HTMLDivElement | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const container = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setUnavailable(true); onUnavailable?.(); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, .1, 1000);
    camera.position.set(0, 2, 8); camera.lookAt(0, 0, 0);
    const ambient = new THREE.HemisphereLight(0xffffff, 0x253746, 2), key = new THREE.DirectionalLight(0xffffff, 3);
    key.position.set(3, 5, 4); scene.add(camera, ambient, key);
    let frame = 0, disposed = false;
    const wake = () => { if (!disposed && !frame) frame = requestAnimationFrame(render); };
    const bridge = createSceneBridge(scene, [{ id: 'camera', name: 'Камера', object: camera }, { id: 'ambient', name: 'Окружающий свет', object: ambient }, { id: 'key', name: 'Основной свет', object: key }], wake, { speed: 1, density: 100, particleSize: 1 }, true);
    bridge.api.bindViewport?.(camera, renderer.domElement);
    function render(now: number) { frame = 0; bridge.prepare(now, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false); bridge.apply(); renderer.render(scene, camera); if (bridge.isRunning(now)) wake(); }
    try {
      applySceneFile(bridge.api, revision);
    } catch {
      disposed = true; cancelAnimationFrame(frame); bridge.dispose(); renderer.dispose(); renderer.domElement.remove();
      setUnavailable(true); onUnavailable?.(); return;
    }
    const resize = () => { const width = container.clientWidth || 1, height = container.clientHeight || 480; renderer.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix(); wake(); };
    const observer = new ResizeObserver(resize); observer.observe(container); resize(); setApi(bridge.api);
    const lost = (event: Event) => { event.preventDefault(); cancelAnimationFrame(frame); frame = 0; setUnavailable(true); onUnavailable?.(); };
    renderer.domElement.addEventListener('webglcontextlost', lost);
    return () => { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); bridge.dispose(); renderer.domElement.removeEventListener('webglcontextlost', lost); renderer.dispose(); renderer.domElement.remove(); };
  }, [revision, onUnavailable]);
  const storageKey = `mitoderm:scene:${source.componentId}:${source.version}:${revision.id}:${instanceId}`;
  return <><div ref={host} className="scene-component__canvas" style={{ width: '100%', height: 480 }} aria-label={`3D-сцена ${source.componentId}`} /><div ref={setLauncherHost} />{unavailable ? fallback ?? <p>3D недоступно в этом браузере.</p> : launcherHost && <SceneEditor document={document} api={api} launcherHost={launcherHost} storageKey={storageKey} sceneId={`${source.componentId}/${source.version}/${revision.id}/${instanceId}`} source={source} initialProject={revision.animations} />}</>;
}
