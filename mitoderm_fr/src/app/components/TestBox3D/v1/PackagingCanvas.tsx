import { createPackaging } from './packaging';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { observeSceneVisibility } from '@app/scene-animation/sceneVisibility';
import { applySceneFile } from '@app/scene-animation/sceneFile';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import type { SceneRevision } from '@app/scene-animation/sceneDocument';
import type { SceneSource } from '@app/scene-animation/objectSchema';
import { createSceneBridge, type SceneEditorAPI } from '@app/scene-animation/sceneBridge';
import { SceneEditor } from '@app/scene-animation/SceneEditor';

/** Local procedural runtime: the editor owns animation, this mount owns GPU resources. */
export function PackagingCanvas({ document, revision, source, instanceId = '', fallback, onUnavailable }: { document?: unknown; revision: SceneRevision; source: SceneSource; instanceId?: string; fallback?: ReactNode; onUnavailable?(): void }) {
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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, .1, 1000);
    camera.position.set(0, 2.6, 13.8); camera.lookAt(0, 0, 0);
    const ambient = new THREE.HemisphereLight(0xffffff, 0x393c45, .65), key = new THREE.DirectionalLight(0xfff2df, 2.4);
    key.position.set(-3, 6, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: .5, far: 30 });
    key.shadow.normalBias = .006; key.shadow.bias = -.0001; key.shadow.radius = 3;
    const fill = new THREE.DirectionalLight(0xe2ebff, .65); fill.position.set(5, 0, 6);
    scene.add(camera, ambient, key, fill);
    const environment = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environmentMap = pmrem.fromScene(environment);
    scene.environment = environmentMap.texture;
    environment.dispose(); pmrem.dispose();
    const packaging = createPackaging();
    packaging.roots.forEach(root => { if (!root.object.parent) scene.add(root.object); });
    let frame = 0, disposed = false;
    const wake = () => { if (!disposed && !frame) frame = requestAnimationFrame(render); };
    const bridge = createSceneBridge(scene, [...packaging.roots, { id: 'camera', name: 'Камера', object: camera }, { id: 'ambient', name: 'Окружающий свет', object: ambient }, { id: 'key', name: 'Основной свет', object: key }, { id: 'fill', name: 'Мягкий заполняющий свет', object: fill }], wake, { speed: 1, density: 100, particleSize: 1 }, true);
    const visibility = observeSceneVisibility(container, wake);
    bridge.api.bindViewport?.(camera, renderer.domElement);
    function render(now: number) { frame = 0; if (disposed || window.document.hidden) return; bridge.prepare(now, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false); if (!visibility.visible) return; bridge.apply(); renderer.render(scene, camera); if (bridge.isRunning(now)) wake(); }
    try {
      applySceneFile(bridge.api, revision);
    } catch {
      disposed = true; cancelAnimationFrame(frame); visibility.dispose(); bridge.dispose(); packaging.dispose(); environmentMap.dispose(); key.shadow.dispose(); renderer.dispose(); renderer.domElement.remove();
      setUnavailable(true); onUnavailable?.(); return;
    }
    const resize = () => { const width = container.clientWidth || 1, height = container.clientHeight || 480; renderer.setSize(width, height); camera.aspect = width / height; if (!bridge.api.cameraViews?.().camera) camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(4.15, 4.55 / camera.aspect) / 13.8)); camera.updateProjectionMatrix(); wake(); };
    const observer = new ResizeObserver(resize); observer.observe(container); resize(); setApi(bridge.api);
    const lost = (event: Event) => { event.preventDefault(); cancelAnimationFrame(frame); frame = 0; setUnavailable(true); onUnavailable?.(); };
    renderer.domElement.addEventListener('webglcontextlost', lost);
    window.document.addEventListener('visibilitychange', wake);
    return () => { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); visibility.dispose(); window.document.removeEventListener('visibilitychange', wake); bridge.dispose(); packaging.dispose(); environmentMap.dispose(); key.shadow.dispose(); renderer.domElement.removeEventListener('webglcontextlost', lost); renderer.dispose(); renderer.domElement.remove(); };
  }, [revision, onUnavailable]);
  const storageKey = `mitoderm:scene:${source.componentId}:${source.version}:${revision.id}:${instanceId}`;
  return <><div ref={host} className="scene-component__canvas" style={{ width: '100%', height: 'clamp(420px, 78vh, 860px)' }} aria-label={`3D-сцена ${source.componentId}`} /><div ref={setLauncherHost} />{unavailable ? fallback ?? <p>3D недоступно в этом браузере.</p> : launcherHost && <SceneEditor document={document} api={api} launcherHost={launcherHost} storageKey={storageKey} sceneId={`${source.componentId}/${source.version}/${revision.id}/${instanceId}`} source={source} initialProject={revision.animations} />}</>;
}
