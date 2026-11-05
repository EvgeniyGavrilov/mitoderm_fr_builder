import * as THREE from 'three';
import { readAnchor, type ScrollViewport } from './scrollAnchors';
import { samplePath, pathResolution, type MotionPath } from './motion';
import { AnimationPlayer, type Property, type SceneProject, type Values } from './model';
import type { ScenePlayback } from './playback';

export interface SceneObjectInfo { id: string; name: string; depth: number; channels: Property[] }
export interface SceneEditorAPI {
  setEnabled(enabled: boolean): void;
  setPlayback?(playback: ScenePlayback | null): void;
  showAxes?(id: string | null): void;
  refresh?(): void;
  objects(): SceneObjectInfo[];
  configure(project: SceneProject): void;
  highlight(id: string | null): void;
  preview(clipId: string, targetId: string, progress: number): void;
  clearPreview(): void;
  emit(name: string): void;
  onEvent?(listener: (name: string) => void): () => void;
  setProgress(name: string, progress: number): void;
}
export interface SceneRoot { id: string; name: string; object: THREE.Object3D }
const transformChannels: Property[] = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'sx', 'sy', 'sz', 'visible'];
export const SCENE_EVENT = 'mitoderm:scene-event';
export const SCENE_PROGRESS = 'mitoderm:scene-progress';
/** Public integration API; values use 0..1 (bytesLoaded / bytesTotal). */
export const sceneAnimation = {
  emit(name: string) { window.dispatchEvent(new CustomEvent(SCENE_EVENT, { detail: { name } })); },
  setProgress(name: string, value: number) { window.dispatchEvent(new CustomEvent(SCENE_PROGRESS, { detail: { name, value } })); },
};

export function createSceneBridge(scene: THREE.Scene, roots: SceneRoot[], wake: () => void, particleSettings: { speed: number; density: number; particleSize: number }, enabled = true) {
  const player = new AnimationPlayer();
  let playback: ScenePlayback | null = null, axesTarget: string | null = null;
  let playbackGuide: { targetId: string; path: MotionPath } | undefined;
  const axes = new THREE.AxesHelper(1.5);
  axes.visible = false; axes.renderOrder = 10001;
  (axes.material as THREE.Material).depthTest = false;
  scene.add(axes);
  const eventListeners = new Set<(name: string) => void>();
  let restore: (() => void)[] = [], highlighted: string | null = null;
  const box = new THREE.Box3();
  const outline = new THREE.Box3Helper(box, 0x60e6d2);
  outline.visible = false; outline.renderOrder = 10000;
  (outline.material as THREE.Material).depthTest = false;
  scene.add(outline);
  const pathGuide = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x72ead0, depthTest: false, transparent: true, opacity: .8 }));
  pathGuide.name = 'animation-path-preview'; pathGuide.renderOrder = 9999; pathGuide.visible = false;
  scene.add(pathGuide);
  let guidePath: MotionPath | undefined, guidePoints: THREE.Vector3[] = [];
  const guideOrigin = new THREE.Vector3(), guidePoint = new THREE.Vector3();
  const sceneInverse = new THREE.Matrix4(), parentToScene = new THREE.Matrix4();
  let pending: Record<string, Values> = {};
  const clones = new Map<THREE.Mesh, { original: THREE.Material | THREE.Material[]; edited: THREE.Material | THREE.Material[] }>();
  const registry = () => {
    const result = new Map<string, { object: THREE.Object3D; info: SceneObjectInfo }>();
    const walk = (object: THREE.Object3D, id: string, name: string, depth: number) => {
      const channels = [...transformChannels];
      const material = object instanceof THREE.Mesh ? (Array.isArray(object.material) ? object.material[0] : object.material) : undefined;
      if (material) channels.push('opacity');
      if (material && 'roughness' in material) channels.push('roughness', 'metalness');
      if ((material && 'color' in material) || object instanceof THREE.Light) channels.push('red', 'green', 'blue');
      if (object instanceof THREE.Light) channels.push('intensity');
      if (id === 'particles') channels.push('speed', 'density', 'particleSize');
      result.set(id, { object, info: { id, name, depth, channels } });
      object.children.forEach((child, index) => walk(child, `${id}/${index}`, child.name || `${child.type} ${index + 1}`, depth + 1));
    };
    roots.forEach(root => walk(root.object, root.id, root.name, 0));
    return result;
  };
  function restoreBase() { restore.reverse().forEach(fn => fn()); restore = []; }
  function apply(object: THREE.Object3D, values: Values) {
    const position = object.position.clone(), rotation = object.rotation.clone(), scale = object.scale.clone(), visible = object.visible;
    restore.push(() => { object.position.copy(position); object.rotation.copy(rotation); object.scale.copy(scale); object.visible = visible; });
    for (const [channel, value] of Object.entries(values) as [Property, number][]) {
      const axis = channel.at(-1) as 'x' | 'y' | 'z';
      if (['x', 'y', 'z'].includes(channel)) object.position[axis] += value;
      if (['rx', 'ry', 'rz'].includes(channel)) object.rotation[axis] += THREE.MathUtils.degToRad(value);
      if (['sx', 'sy', 'sz'].includes(channel)) object.scale[axis] *= value;
      if (channel === 'visible') object.visible = value >= .5;
    }
    const materialChannels = ['opacity', 'roughness', 'metalness', 'red', 'green', 'blue'];
    if (object instanceof THREE.Mesh && Object.keys(values).some(key => materialChannels.includes(key))) {
      if (!clones.has(object)) {
        const original = object.material;
        const clone = (material: THREE.Material) => { const copy = material.clone(); copy.onBeforeCompile = material.onBeforeCompile; copy.customProgramCacheKey = material.customProgramCacheKey; return copy; };
        clones.set(object, { original, edited: Array.isArray(original) ? original.map(clone) : clone(original) });
      }
      const { original, edited } = clones.get(object)!;
      const sources = Array.isArray(original) ? original : [original];
      const materials = Array.isArray(edited) ? edited : [edited];
      materials.forEach((material, index) => { material.copy(sources[index]); material.onBeforeCompile = sources[index].onBeforeCompile; material.customProgramCacheKey = sources[index].customProgramCacheKey; });
      object.material = edited;
      restore.push(() => { object.material = original; });
      materials.forEach(material => {
        for (const channel of ['opacity', 'roughness', 'metalness'] as const) {
          if (values[channel] === undefined || !(channel in material)) continue;
          const target = material as THREE.MeshStandardMaterial, before = target[channel];
          restore.push(() => { target[channel] = before; }); target[channel] = values[channel]!;
        }
        if (values.opacity !== undefined) {
          const transparent = material.transparent, depthWrite = material.depthWrite;
          restore.push(() => { if (material.transparent !== transparent) material.needsUpdate = true; material.transparent = transparent; material.depthWrite = depthWrite; });
          const next = transparent || values.opacity < 1;
          if (material.transparent !== next) material.needsUpdate = true;
          material.transparent = next; if (values.opacity < 1) material.depthWrite = false;
        }
        if ('color' in material) applyColor((material as THREE.MeshStandardMaterial).color, values);
      });
    }
    if (object instanceof THREE.Light) {
      const intensity = object.intensity; restore.push(() => { object.intensity = intensity; });
      if (values.intensity !== undefined) object.intensity = values.intensity;
      applyColor(object.color, values);
    }
  }
  function applyColor(color: THREE.Color, values: Values) {
    const original = color.clone(); restore.push(() => color.copy(original));
    if (values.red !== undefined) color.r = values.red;
    if (values.green !== undefined) color.g = values.green;
    if (values.blue !== undefined) color.b = values.blue;
  }
  let pin: { targets: THREE.Object3D[]; viewport: ScrollViewport } | null = null;
  const anchors = () => {
    const values: Record<string, number> = {};
    pin = null;
    for (const anchor of player.project.anchors) {
      const reading = readAnchor(anchor);
      if (!reading) continue;
      values[anchor.id] = reading.progress;
      if (anchor.pin && anchor.endSelector && reading.progress >= 0 && reading.progress <= 1) {
        const bindings = player.project.bindings.filter(binding => binding.enabled && binding.driver === 'scroll' && binding.source === anchor.id && reading.progress >= binding.start && reading.progress <= binding.end);
        if (bindings.length) {
          const objects = registry();
          const targets = bindings.flatMap(binding => { const target = objects.get(binding.targetId)?.object; return target ? [target] : []; });
          if (targets.length) pin = pin ? { ...pin, targets: [...new Set([...pin.targets, ...targets])] } : { targets, viewport: reading.viewport };
        }
      }
    }
    return values;
  };
  const api: SceneEditorAPI = {
    setEnabled(value) {
      if (enabled === value) return;
      restoreBase(); enabled = value;
      player.setProject(player.project);
      playback?.reset();
      pending = {}; pin = null; highlighted = null; playbackGuide = undefined;
      outline.visible = false; pathGuide.visible = false;
      axes.visible = false;
      Object.assign(particleSettings, { speed: 1, density: 100, particleSize: 1 });
      wake();
    },
    setPlayback(next) { restoreBase(); playback?.reset(); playback = next; pending = {}; pin = null; playbackGuide = undefined; pathGuide.visible = false; wake(); },
    showAxes(id) { axesTarget = id; if (!id) axes.visible = false; wake(); },
    refresh: wake,
    objects: () => [...registry().values()].map(entry => entry.info),
    configure(project) { restoreBase(); player.setProject(project); wake(); },
    highlight(id) { highlighted = enabled ? id : null; if (!highlighted) outline.visible = false; wake(); },
    preview(clipId, targetId, progress) { if (!enabled) return; player.preview = { clipId, targetId, progress }; wake(); },
    clearPreview() { player.preview = null; pathGuide.visible = false; wake(); },
    emit(name) {
      if (!enabled) return;
      // A real scene interaction takes over from the editor's temporary preview.
      player.preview = null; pathGuide.visible = false;
      eventListeners.forEach(listener => listener(name));
      if (playback) playback.emit(name, performance.now()); else player.emit(name, performance.now()); wake();
    },
    onEvent(listener) { eventListeners.add(listener); return () => { eventListeners.delete(listener); }; },
    setProgress(name, progress) { if (!enabled) return; if (playback) playback.setProgress(name, progress); else player.setProgress(name, progress); wake(); },
  };
  const event = (event: Event) => { const detail = (event as CustomEvent).detail; if (detail && typeof detail.name === 'string') api.emit(detail.name); };
  const progress = (event: Event) => { const detail = (event as CustomEvent).detail; if (detail && typeof detail.name === 'string' && typeof detail.value === 'number') api.setProgress(detail.name, detail.value); };
  window.addEventListener(SCENE_EVENT, event); window.addEventListener(SCENE_PROGRESS, progress);
  // Scroll capture also observes nested overflow containers used in the page editor.
  window.addEventListener('scroll', wake, true); window.addEventListener('resize', wake);
  return {
    api, restoreBase,
    getPin: () => pin,
    renderPinned(render: () => void) {
      if (!pin) { render(); return; }
      const saved: [THREE.Object3D, boolean][] = [];
      for (const root of scene.children) {
        if (root instanceof THREE.Light || root instanceof THREE.Camera || root === outline || root === pathGuide || root === axes) continue;
        const containsTarget = pin.targets.some(target => { for (let node: THREE.Object3D | null = target; node; node = node.parent) if (node === root) return true; return false; });
        if (!containsTarget) { saved.push([root, root.visible]); root.visible = false; }
      }
      try { render(); } finally { saved.forEach(([object, visible]) => { object.visible = visible; }); }
    },
    prepare(now: number, reduced = false) {
      restoreBase();
      if (enabled && playback) {
        const evaluation = playback.evaluate(now, reduced);
        pending = evaluation.values;
        playbackGuide = evaluation.guide;
        const objects = registry();
        pin = evaluation.pin ? { viewport: evaluation.pin.viewport, targets: evaluation.pin.targetIds.flatMap(id => { const target = objects.get(id)?.object; return target ? [target] : []; }) } : null;
      } else pending = enabled ? player.evaluate(now, anchors(), reduced) : {};
      particleSettings.speed = pending.particles?.speed ?? 1;
      particleSettings.density = pending.particles?.density ?? 100;
      particleSettings.particleSize = pending.particles?.particleSize ?? 1;
    },
    apply() {
      if (!enabled) return;
      if (!highlighted && !axesTarget && Object.keys(pending).length === 0) { outline.visible = false; pathGuide.visible = false; axes.visible = false; return; }
      const objects = registry();
      const preview = player.preview;
      const previewTarget = playbackGuide ? objects.get(playbackGuide.targetId)?.object : preview ? objects.get(preview.targetId)?.object : undefined;
      const path = playbackGuide?.path ?? (preview ? player.project.clips.find(clip => clip.id === preview.clipId)?.path : undefined);
      if (previewTarget) guideOrigin.copy(previewTarget.position);
      for (const [id, values] of Object.entries(pending)) {
        const entry = objects.get(id);
        if (entry) apply(entry.object, Object.fromEntries(Object.entries(values).filter(([key]) => entry.info.channels.includes(key as Property))));
      }
      const axisObject = axesTarget ? objects.get(axesTarget)?.object : undefined;
      axes.visible = Boolean(axisObject);
      if (axisObject) {
        axisObject.updateWorldMatrix(true, true);
        box.setFromObject(axisObject);
        if (box.isEmpty()) axisObject.getWorldPosition(axes.position); else box.getCenter(axes.position);
        scene.worldToLocal(axes.position);
        axisObject.getWorldQuaternion(axes.quaternion);
        axes.quaternion.premultiply(scene.getWorldQuaternion(new THREE.Quaternion()).invert());
      }
      pathGuide.visible = Boolean(path && previewTarget);
      if (path && previewTarget) {
        if (guidePath !== path) {
          guidePath = path;
          const count = pathResolution(path);
          guidePoints = Array.from({ length: count + 1 }, (_, i) => new THREE.Vector3(...samplePath(path, i / count)));
          if (pathGuide.geometry.getAttribute('position')?.count !== guidePoints.length) {
            pathGuide.geometry.dispose();
            pathGuide.geometry = new THREE.BufferGeometry();
            pathGuide.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(guidePoints.length * 3), 3));
          }
        }
        scene.updateWorldMatrix(true, false); sceneInverse.copy(scene.matrixWorld).invert();
        if (previewTarget.parent) {
          previewTarget.parent.updateWorldMatrix(true, false);
          parentToScene.multiplyMatrices(sceneInverse, previewTarget.parent.matrixWorld);
        } else parentToScene.copy(sceneInverse);
        const positions = pathGuide.geometry.getAttribute('position');
        guidePoints.forEach((point, index) => {
          guidePoint.copy(point).add(guideOrigin).applyMatrix4(parentToScene);
          positions.setXYZ(index, guidePoint.x, guidePoint.y, guidePoint.z);
        });
        positions.needsUpdate = true; pathGuide.geometry.computeBoundingSphere();
      }
      outline.visible = false;
      const target = highlighted ? objects.get(highlighted)?.object : undefined;
      if (target) {
        target.updateWorldMatrix(true, true);
        box.setFromObject(target);
        if (box.isEmpty()) { const center = target.getWorldPosition(new THREE.Vector3()); box.setFromCenterAndSize(center, new THREE.Vector3(.4, .4, .4)); }
        outline.visible = true;
        // Tint physical surfaces too: the floor extends beyond the camera, so its
        // bounding box alone would not identify it inside the visible viewport.
        const tinted = new Set<THREE.MeshStandardMaterial>();
        if (highlighted === 'floor' || highlighted === 'particles') target.traverse(child => {
          if (!(child instanceof THREE.Mesh)) return;
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          for (const material of materials) if (material instanceof THREE.MeshStandardMaterial && !tinted.has(material)) {
            tinted.add(material);
            const color = material.emissive.clone(), intensity = material.emissiveIntensity;
            restore.push(() => { material.emissive.copy(color); material.emissiveIntensity = intensity; });
            material.emissive.setHex(0x38b9a0); material.emissiveIntensity = .35;
          }
        });
      }
    },
    isRunning: (now: number) => enabled && (playback ? playback.isRunning(now) : player.isRunning(now)),
    dispose() {
      restoreBase();
      eventListeners.clear();
      playback?.reset(); axes.removeFromParent(); axes.geometry.dispose(); (axes.material as THREE.Material).dispose();
      window.removeEventListener(SCENE_EVENT, event); window.removeEventListener(SCENE_PROGRESS, progress);
      window.removeEventListener('scroll', wake, true); window.removeEventListener('resize', wake);
      pathGuide.removeFromParent(); pathGuide.geometry.dispose(); pathGuide.material.dispose();
      outline.removeFromParent(); outline.geometry.dispose(); (outline.material as THREE.Material).dispose();
      clones.forEach(({ original, edited }, mesh) => { const current = Array.isArray(edited) ? edited : [edited]; current.forEach(material => material.dispose()); mesh.material = original; });
    },
  };
}
