import { registerSceneReadiness } from './sceneReadiness';
import { videoBackdropViewport, VIDEO_VIEWPORT_EVENT } from './video/backdrop';
import { observeSceneVisibility } from './sceneVisibility';
import { sceneAutoplayActive, scenePlayerOwned, SCENE_PLAYBACK_EVENT, type ScenePlaybackEventDetail } from './slidePlayback';
import { applySceneFile } from './sceneFile';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import type { SceneRevision } from './sceneDocument';
import type { SceneSource } from './objectSchema';
import { createSceneBridge, type SceneEditorAPI } from './sceneBridge';
import { SceneEditor } from './SceneEditor';
import { measureVideoFrameRate, resolveVideoURL } from './video/media';
import { createSceneResizeObserver, sceneResizeDisabled } from './observerPolicy';

/** A reusable canvas for generated component scenes; every GPU resource belongs to this mount. */
export function SceneCanvas({ document, revision, source, instanceId = '', fallback, onUnavailable, height = 480, onReadyChange }: { document?: unknown; revision: SceneRevision; source: SceneSource; instanceId?: string; fallback?: ReactNode; onUnavailable?(): void; height?: string | number; onReadyChange?(ready: boolean): void }) {
  const host = useRef<HTMLDivElement>(null);
  const [api, setApi] = useState<SceneEditorAPI>();
  const [launcherHost, setLauncherHost] = useState<HTMLDivElement | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const readinessCallback = useRef(onReadyChange);
  readinessCallback.current = onReadyChange;
  useEffect(() => {
    readinessCallback.current?.(false);
    const readiness = registerSceneReadiness({ ...source, instanceId });
    const container = host.current!;
    let renderer: THREE.WebGLRenderer;
    const videoOnly = !!revision.video?.enabled;
    try { renderer = new THREE.WebGLRenderer({ antialias: !videoOnly, alpha: true }); } catch { setUnavailable(true); onUnavailable?.(); return () => readiness.dispose(); }
    renderer.setPixelRatio(videoOnly && window.innerWidth < 768 ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    if (revision.video?.useWebGL === false) renderer.domElement.style.opacity = '0';
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, .1, 1000);
    camera.position.set(0, 2, 8); camera.lookAt(0, 0, 0);
    const ambient = new THREE.HemisphereLight(0xffffff, 0x253746, 2), key = new THREE.DirectionalLight(0xffffff, 3);
    key.position.set(3, 5, 4); scene.add(camera, ambient, key);
    let frame = 0, disposed = false;
    const wake = () => { if (!disposed && !frame) frame = requestAnimationFrame(render); };
    const bridge = createSceneBridge(scene, [{ id: 'camera', name: 'Камера', object: camera }, { id: 'ambient', name: 'Окружающий свет', object: ambient }, { id: 'key', name: 'Основной свет', object: key }], wake, { speed: 1, density: 100, particleSize: 1 }, true);
    const visibility = observeSceneVisibility(container, wake);
    bridge.api.bindViewport?.(camera, renderer.domElement);
    function render(now: number) {
      frame = 0; if (disposed || window.document.hidden) return;
      const native = bridge.api.videoStatus?.().native ?? false, canvasOpacity = native ? '0' : '';
      if (renderer.domElement.style.opacity !== canvasOpacity) renderer.domElement.style.opacity = canvasOpacity;
      if (native) return;
      bridge.prepare(now, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
      const preview = bridge.api.videoStatus?.().preview ?? false;
      if (!preview && !(videoBackdropViewport(renderer.domElement)?.visible ?? visibility.visible)) return;
      bridge.apply(); renderer.render(scene, camera); if (bridge.isRunning(now)) wake();
    }
    try {
      applySceneFile(bridge.api, revision, source);
    } catch {
      disposed = true; cancelAnimationFrame(frame); visibility.dispose(); bridge.dispose(); renderer.dispose(); renderer.domElement.remove();
      setUnavailable(true); onUnavailable?.(); return () => readiness.dispose();
    }
    const metadataController = new AbortController();
    let unsubscribeMetadata: (() => void) | undefined;
    if (revision.video?.enabled && revision.video.sourceFps === undefined) {
      const initial = revision.video;
      unsubscribeMetadata = bridge.api.onObjectsChange?.(() => {
        const current = bridge.api.video?.();
        if (!current?.enabled || current.src !== initial.src || current.duration !== initial.duration || current.sourceFps !== undefined) metadataController.abort();
      });
      void measureVideoFrameRate(resolveVideoURL(initial.src, source), metadataController.signal).then(metadata => {
        if (metadataController.signal.aborted || metadata.sourceFps === undefined) return;
        const current = bridge.api.video?.();
        if (current?.src === initial.src && current.duration === initial.duration && current.sourceFps === undefined) bridge.api.setVideo?.({ ...current, ...metadata });
      }).catch(() => {}).finally(() => unsubscribeMetadata?.());
    }
    const slidePlayback = (event: Event) => {
      const detail = (event as CustomEvent<ScenePlaybackEventDetail>).detail;
      if (detail.target !== container && !detail.target.contains(container)) return;
      if (detail.playing) void bridge.api.playVideo?.(detail.loop);
      else bridge.api.previewVideo?.(detail.preserveLayout ? bridge.api.videoStatus?.().time ?? null : null);
    };
    window.addEventListener(SCENE_PLAYBACK_EVENT, slidePlayback);
    if (sceneAutoplayActive(container)) void bridge.api.playVideo?.();
    else if (scenePlayerOwned(container)) bridge.api.previewVideo?.(bridge.api.videoStatus?.().time ?? null);
    let contextLost = false;
    const updateReadiness = () => {
      const next = !disposed && !contextLost && (bridge.api.videoStatus?.().pageReady ?? bridge.api.videoStatus?.().ready ?? true);
      readiness.setReady(next); readinessCallback.current?.(next);
    };
    const unsubscribeReadiness = bridge.api.onVideoStatus?.(updateReadiness);
    updateReadiness();
    let viewportWidth = 0, viewportHeight = 0, allocated = false, resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const resize = (force = false) => {
      if (disposed || contextLost || (!force && sceneResizeDisabled())) return;
      const viewport = videoBackdropViewport(renderer.domElement), width = viewport?.width || container.clientWidth || 1, height = viewport?.height || container.clientHeight || 480;
      if (width !== viewportWidth || height !== viewportHeight) {
        viewportWidth = width; viewportHeight = height; camera.aspect = width / height; camera.updateProjectionMatrix();
        const allocate = () => { resizeTimer = undefined; if (!disposed && !contextLost) { allocated = true; renderer.setSize(width, height, false); wake(); } };
        if (!allocated) allocate();
        else { if (resizeTimer) clearTimeout(resizeTimer); resizeTimer = setTimeout(allocate, 120); }
      }
      wake();
    };
    renderer.domElement.addEventListener(VIDEO_VIEWPORT_EVENT, resize);
    const observer = createSceneResizeObserver(resize); observer?.observe(container); resize(true); setApi(bridge.api);
    const lost = (event: Event) => { event.preventDefault(); contextLost = true; if (resizeTimer) clearTimeout(resizeTimer); readiness.setReady(false); readinessCallback.current?.(false); cancelAnimationFrame(frame); frame = 0; setUnavailable(true); onUnavailable?.(); };
    renderer.domElement.addEventListener('webglcontextlost', lost);
    window.document.addEventListener('visibilitychange', wake);
    return () => { metadataController.abort(); unsubscribeMetadata?.(); unsubscribeReadiness?.(); readiness.dispose(); disposed = true; if (resizeTimer) clearTimeout(resizeTimer); cancelAnimationFrame(frame); observer.disconnect(); visibility.dispose(); renderer.domElement.removeEventListener(VIDEO_VIEWPORT_EVENT, resize); window.document.removeEventListener('visibilitychange', wake); window.removeEventListener(SCENE_PLAYBACK_EVENT, slidePlayback); bridge.dispose(); renderer.domElement.removeEventListener('webglcontextlost', lost); renderer.dispose(); renderer.domElement.remove(); };
  }, [revision, onUnavailable, source.componentId, source.version, instanceId]);
  const storageKey = `mitoderm:scene:${source.componentId}:${source.version}:${revision.id}:${instanceId}`;
  return <><div ref={host} className="scene-component__canvas" data-scene-canvas={`${source.componentId}/${source.version}/${revision.id}`} data-scene-height={typeof height === 'number' ? `${height}px` : height} style={{ width: '100%', height, position: 'relative', overflow: 'hidden' }} aria-label={`3D-сцена ${source.componentId}`} /><div ref={setLauncherHost} />{unavailable ? fallback ?? <p>3D недоступно в этом браузере.</p> : launcherHost && <SceneEditor document={document} api={api} launcherHost={launcherHost} storageKey={storageKey} sceneId={`${source.componentId}/${source.version}/${revision.id}/${instanceId}`} source={source} initialProject={revision.animations} />}</>;
}
