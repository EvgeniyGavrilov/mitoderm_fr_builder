import { createVideoRuntime, type VideoStatus } from './video/runtime';
import { VIDEO_ID, type SceneVideo } from './video/model';
import type { SceneSource } from './objectSchema';
import { applyCameraView, readCameraView, validateCameraView, type CameraView } from './cameraView';
import { createViewportGizmo, type GizmoMode } from './viewportGizmo';
import * as THREE from 'three';
import { isSceneEditorScroll, readAnchor, type ScrollViewport } from './scrollAnchors';
import { samplePath, pathResolution, type MotionPath } from './motion';
import { AnimationPlayer, uid, type Property, type SceneProject, type Values } from './model';
import type { ScenePlayback } from './playback';
import { validateSettings, type ObjectSettings, type ObjectSettingsAdapter, type ObjectField } from './objectSchema';
import { parseSceneObjects, type SceneObjectDefinition } from './sceneObjects';
import { createSceneObject } from './sceneObjectFactory';
import { createSceneHierarchy, type SceneHierarchyState } from './sceneHierarchy';

export interface SceneObjectInfo { id: string; name: string; depth: number; channels: Property[]; sourceFile?: string; fields?: ObjectField[]; copyable?: boolean; added?: boolean; parentId?: string | null; group?: boolean; camera?: boolean; video?: boolean }
export interface PageRuntime {
  project: SceneProject; playback: ScenePlayback | null; enabled: boolean;
  cameraViews: Record<string, CameraView>; hidden: string[];
}
export interface SceneEditorAPI {
  video?(): SceneVideo | null;
  setVideo?(video: SceneVideo | null): void;
  setVideoSource?(source: SceneSource): void;
  videoStatus?(): VideoStatus;
  onVideoStatus?(listener: () => void): () => void;
  previewVideo?(time: number | null): void;
  playVideo?(loop?: boolean, preserveLayout?: boolean): Promise<void>;
  editSession?(active: boolean): void;
  setPageRuntime?(runtime: PageRuntime): void;
  bindViewport?(camera: THREE.Camera, canvas: HTMLCanvasElement): void;
  setGizmo?(id: string | null, mode: GizmoMode): void;
  onTransform?(listener: (id: string, values: Values) => void): () => void;
  cameraViews?(): Record<string, CameraView>;
  readCamera?(id: string): CameraView | null;
  setCameraView?(id: string, view: CameraView | null): void;
  reparent?(id: string, parentId: string | null): void;
  groupObjects?(id: string, targetId: string): string;
  renameGroup?(id: string, name: string): void;
  resetHierarchy?(): void;
  hierarchy?(): SceneHierarchyState;
  restoreHierarchy?(state: SceneHierarchyState): void;
  onObjectsChange?(listener: () => void): () => void;
  readSettings?(id: string): ObjectSettings;
  writeSettings?(id: string, values: ObjectSettings): void;
  addObject?(definition: SceneObjectDefinition): void;
  removeObject?(id: string): void;
  duplicateObject?(id: string): string;
  addedObjects?(): SceneObjectDefinition[];
  setEnabled(enabled: boolean): void;
  /** Editor visibility mask; applied after procedural poses and animations. */
  setHidden?(ids: string[]): void;
  /** Temporarily isolate one subtree, overriding the editor visibility mask. */
  setSolo?(id: string | null): void;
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
export interface SceneRoot { templateKind?: 'vial'; id: string; name: string; object: THREE.Object3D; sourceFile?: string; settings?: ObjectSettingsAdapter }
const transformChannels: Property[] = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'sx', 'sy', 'sz', 'visible'];
export const SCENE_EVENT = 'mitoderm:scene-event';
export const SCENE_PROGRESS = 'mitoderm:scene-progress';
/** Public integration API; values use 0..1 (bytesLoaded / bytesTotal). */
export const sceneAnimation = {
  emit(name: string) { window.dispatchEvent(new CustomEvent(SCENE_EVENT, { detail: { name } })); },
  setProgress(name: string, value: number) { window.dispatchEvent(new CustomEvent(SCENE_PROGRESS, { detail: { name, value } })); },
};

export function createSceneBridge(scene: THREE.Scene, roots: SceneRoot[], wake: () => void, particleSettings: { speed: number; density: number; particleSize: number }, enabled = true) {
  const videoRuntime = createVideoRuntime(scene, wake);
  const added = new Map<string, { definition: SceneObjectDefinition; root: ReturnType<typeof createSceneObject> }>();
  const objectListeners = new Set<() => void>();
  const changed = () => { objectListeners.forEach(listener => listener()); wake(); };
  let player = new AnimationPlayer();
  const cameraViews = new Map<string, CameraView>();
  const transformListeners = new Set<(id: string, values: Values) => void>();
  let gizmo: ReturnType<typeof createViewportGizmo> | undefined, gizmoId: string | null = null, gizmoMode: GizmoMode = 'translate';
  const gizmoBase = new THREE.Object3D();
  let playback: ScenePlayback | null = null, axesTarget: string | null = null;
  let hidden = new Set<string>();
  let soloId: string | null = null;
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
  const identities = new WeakMap<THREE.Object3D, { id: string; name: string; sourceFile?: string; settings?: ObjectSettingsAdapter; templateKind?: 'vial' }>();
  const hierarchy = createSceneHierarchy(scene, () => registry());
  type RuntimeState = { player: AnimationPlayer; playback: ScenePlayback | null; enabled: boolean; cameras: Map<string, CameraView>; hidden: Set<string>; soloId: string | null };
  let pageRuntime: RuntimeState | null = null;
  const captureRuntime = (): RuntimeState => ({ player, playback, enabled, cameras: new Map(cameraViews), hidden: new Set(hidden), soloId });
  function restoreRuntime(state: RuntimeState) {
    restoreBase(); player = state.player; playback = state.playback; enabled = state.enabled;
    videoRuntime.enable(enabled);
    cameraViews.clear(); state.cameras.forEach((view, id) => cameraViews.set(id, view)); hidden = state.hidden; soloId = state.soloId;
    pending = {}; pin = null; playbackGuide = undefined; highlighted = null; axesTarget = null; gizmoId = null;
    outline.visible = false; axes.visible = false; pathGuide.visible = false; gizmo?.select(null, gizmoMode); wake();
  }
  const registry = () => {
    const result = new Map<string, { object: THREE.Object3D; info: SceneObjectInfo; settings?: ObjectSettingsAdapter }>();
    const allRoots = [...roots, ...[...added.values()].map(item => item.root)];
    allRoots.forEach(root => identities.set(root.object, root));
    const visited = new Set<THREE.Object3D>();
    const walk = (object: THREE.Object3D, fallbackId: string, name: string, sourceFile?: string) => {
      if (visited.has(object)) return; visited.add(object);
      if (hierarchy.isFrame(object)) { object.children.forEach(child => walk(child, fallbackId, child.name, sourceFile)); return; }
      if (!identities.has(object)) identities.set(object, { id: fallbackId, name, sourceFile });
      const identity = identities.get(object)!, id = identity.id;
      const channels = [...transformChannels];
      const material = object instanceof THREE.Mesh ? (Array.isArray(object.material) ? object.material[0] : object.material) : undefined;
      if (material) channels.push('opacity');
      if (material && 'roughness' in material) channels.push('roughness', 'metalness');
      if ((material && 'color' in material) || object instanceof THREE.Light) channels.push('red', 'green', 'blue');
      if (object instanceof THREE.Light) channels.push('intensity');
      if (id === 'particles') channels.push('speed', 'density', 'particleSize');
      const settings = identity.settings;
      for (const field of settings?.fields ?? []) if (field.channel && !channels.includes(field.channel)) channels.push(field.channel);
      result.set(id, { object, settings, info: { id, name: identity.name, depth: 0, channels, parentId: null, group: object instanceof THREE.Group, camera: object instanceof THREE.PerspectiveCamera, ...(identity.sourceFile ? { sourceFile: identity.sourceFile } : {}), ...(identity.templateKind === 'vial' ? { copyable: true } : {}), ...(settings ? { fields: settings.fields } : {}), ...(added.has(id) ? { added: true } : {}) } });
      object.children.forEach((child, index) => walk(child, `${id}/${child.userData.sceneObjectId ?? index}`, child.name || `${child.type} ${index + 1}`, identity.sourceFile));
    };
    allRoots.forEach(root => walk(root.object, root.id, root.name, root.sourceFile));
    hierarchy.objects().forEach(object => { const identity = identities.get(object)!; walk(object, identity.id, identity.name, identity.sourceFile); });
    for (const entry of result.values()) {
      for (let parent = entry.object.parent; parent; parent = parent.parent) {
        const identity = identities.get(parent);
        if (identity && result.has(identity.id)) { entry.info.parentId = identity.id; break; }
      }
    }
    // Procedural objects (for example letters) may be replaced outside the editor.
    // Their animation-only materials must not retain the old meshes until unmount.
    for (const [mesh, clone] of clones) if (!visited.has(mesh)) {
      (Array.isArray(clone.edited) ? clone.edited : [clone.edited]).forEach(material => material.dispose());
      mesh.material = clone.original; clones.delete(mesh);
    }
    type Entry = typeof result extends Map<string, infer Item> ? Item : never;
    const children = new Map<string | null, [string, Entry][]>();
    for (const [id, entry] of result) {
      const parent = entry.info.parentId ?? null;
      const siblings = children.get(parent) ?? []; siblings.push([id, entry]); children.set(parent, siblings);
    }
    const ordered = new Map<string, Entry>();
    const append = (parentId: string | null, depth: number) => {
      for (const [id, entry] of children.get(parentId) ?? []) { entry.info.depth = depth; ordered.set(id, entry); append(id, depth + 1); }
    };
    append(null, 0); return ordered;
  };
  function restoreBase() { restore.reverse().forEach(fn => fn()); restore = []; }
  function visibleInScene(object: THREE.Object3D) {
    for (let node: THREE.Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
    return true;
  }
  function within(object: THREE.Object3D, root: THREE.Object3D) {
    for (let node: THREE.Object3D | null = object; node; node = node.parent) if (node === root) return true;
    return false;
  }
  const related = (object: THREE.Object3D, root: THREE.Object3D) => within(object, root) || within(root, object);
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
      const transparentModes = materials.map(material => material.transparent);
      materials.forEach((material, index) => { material.copy(sources[index]); material.onBeforeCompile = sources[index].onBeforeCompile; material.customProgramCacheKey = sources[index].customProgramCacheKey; });
      object.material = edited;
      restore.push(() => { object.material = original; });
      materials.forEach((material, index) => {
        for (const channel of ['opacity', 'roughness', 'metalness'] as const) {
          if (values[channel] === undefined || !(channel in material)) continue;
          const target = material as THREE.MeshStandardMaterial; target[channel] = values[channel]!;
        }
        if (values.opacity !== undefined) {
          material.transparent = material.transparent || values.opacity < 1;
          if (values.opacity < 1) material.depthWrite = false;
        }
        // The clone is off-scene between frames; don't toggle its shader mode back
        // to the source mode on restore and invalidate shader state every frame.
        if (transparentModes[index] !== material.transparent) material.needsUpdate = true;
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
    const used = new Set(player.project.bindings.filter(binding => binding.enabled && binding.driver === 'scroll').map(binding => binding.source));
    for (const anchor of player.project.anchors) {
      if (!used.has(anchor.id)) continue;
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
    video: videoRuntime.get, setVideoSource: videoRuntime.source, videoStatus: videoRuntime.status,
    onVideoStatus: videoRuntime.subscribe, previewVideo: videoRuntime.preview, playVideo: videoRuntime.play,
    setVideo(value) { restoreBase(); videoRuntime.set(value); changed(); },
    editSession(active) {
      if (active && !pageRuntime) {
        restoreBase(); pageRuntime = captureRuntime();
        player = new AnimationPlayer(); player.setProject(pageRuntime.player.project); playback = null; enabled = true; videoRuntime.enable(true); wake();
      } else if (!active && pageRuntime) {
        const saved = pageRuntime; pageRuntime = null; playback?.reset(); restoreRuntime(saved);
      }
    },
    setPageRuntime(runtime) {
      const next = new AnimationPlayer(); next.setProject(runtime.project);
      const state: RuntimeState = { player: next, playback: runtime.playback, enabled: runtime.enabled, cameras: new Map(Object.entries(runtime.cameraViews)), hidden: new Set(runtime.hidden), soloId: null };
      if (pageRuntime) pageRuntime = state; else restoreRuntime(state);
    },
    bindViewport(camera, canvas) { videoRuntime.bind(canvas); gizmo?.dispose(); gizmo = createViewportGizmo(scene, camera, canvas, wake, (id, values) => transformListeners.forEach(fn => fn(id, values))); },
    setGizmo(id, mode) { gizmoId = id; gizmoMode = mode; gizmo?.select(enabled ? id : null, mode); },
    onTransform(listener) { transformListeners.add(listener); return () => { transformListeners.delete(listener); }; },
    cameraViews: () => Object.fromEntries([...cameraViews].map(([id, view]) => [id, validateCameraView(view)])),
    readCamera(id) { const camera = registry().get(id)?.object; return camera instanceof THREE.PerspectiveCamera ? cameraViews.get(id) ?? readCameraView(camera) : null; },
    setCameraView(id, view) {
      if (!(registry().get(id)?.object instanceof THREE.PerspectiveCamera)) throw new Error('Выберите перспективную камеру.');
      if (view) cameraViews.set(id, validateCameraView(view)); else cameraViews.delete(id);
      restoreBase(); wake();
    },
    groupObjects(id, targetId) {
      restoreBase();
      const entries = registry(), source = entries.get(id), target = entries.get(targetId);
      if (!source || !target || id === targetId) throw new Error('Выберите два разных объекта.');
      for (const [object, other] of [[source.object, target.object], [target.object, source.object]]) {
        for (let node: THREE.Object3D | null = object.parent; node; node = node.parent) {
          if (node === other) throw new Error('Нельзя объединить родителя с его потомком.');
        }
      }
      const parentId = target.info.parentId ?? null, parent = parentId ? entries.get(parentId)!.object : scene;
      parent.updateWorldMatrix(true, false);
      if (Math.abs(parent.matrixWorld.determinant()) < 1e-12) throw new Error('Нельзя создать группу внутри объекта с нулевым масштабом.');
      if (added.size >= 200) throw new Error('Достигнут лимит объектов.');
      const definition: SceneObjectDefinition = { id: `asset-${uid()}`, name: 'Новая группа', kind: 'group', settings: {} };
      const root = createSceneObject(definition); scene.add(root.object); added.set(root.id, { definition, root });
      // Notify once: persistence and the tree must see the complete operation.
      hierarchy.move(root.id, parentId);
      hierarchy.move(targetId, root.id); hierarchy.move(id, root.id);
      changed(); return root.id;
    },
    renameGroup(id, name) {
      const item = added.get(id), value = name.trim();
      if (!item || item.definition.kind !== 'group') throw new Error('Выберите созданную группу.');
      if (!value || value.length > 120) throw new Error('Введите название группы (до 120 символов).');
      item.definition.name = value; item.root.name = value; item.root.object.name = value; changed();
    },
    reparent(id, parentId) { restoreBase(); hierarchy.move(id, parentId); changed(); },
    resetHierarchy() { restoreBase(); hierarchy.dispose(); changed(); },
    hierarchy: () => hierarchy.snapshot(),
    restoreHierarchy(state) { restoreBase(); hierarchy.load(state); changed(); },
    onObjectsChange(listener) { objectListeners.add(listener); return () => { objectListeners.delete(listener); }; },
    readSettings(id) { restoreBase(); wake(); return registry().get(id)?.settings?.read() ?? {}; },
    writeSettings(id, values) {
      restoreBase();
      const settings = registry().get(id)?.settings;
      if (!settings) throw new Error('У объекта нет редактируемых исходных настроек.');
      settings.write(validateSettings(settings.fields, values)); changed();
    },
    addedObjects: () => [...added.values()].map(({ definition, root }) => ({ ...definition, settings: root.settings!.read() })),
    addObject(input) {
      const [definition] = parseSceneObjects([input]);
      if (registry().has(definition.id) || added.size >= 200) throw new Error('ID уже занят или достигнут лимит объектов.');
      const root = createSceneObject(definition); scene.add(root.object); added.set(root.id, { definition, root }); changed();
    },
    duplicateObject(id) {
      restoreBase();
      const entry = registry().get(id);
      if (!entry?.info.copyable || !entry.settings) throw new Error('У объекта нет шаблона для копирования.');
      if (added.size >= 200) throw new Error('Достигнут лимит объектов.');
      entry.object.updateWorldMatrix(true, false);
      const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
      entry.object.matrixWorld.decompose(position, quaternion, scale);
      if (Math.max(Math.abs(scale.x-scale.y), Math.abs(scale.x-scale.z)) > 1e-5) throw new Error('Для копирования флакона задайте одинаковый масштаб XYZ.');
      const angles = new THREE.Euler().setFromQuaternion(quaternion);
      const definition: SceneObjectDefinition = { id: `asset-${uid()}`, name: `${entry.info.name.slice(0,105)} — копия`, kind: 'vial', settings: {
        ...entry.settings.read(), x: position.x+.65, y: position.y, z: position.z, size: scale.x,
        rx: THREE.MathUtils.radToDeg(angles.x), ry: THREE.MathUtils.radToDeg(angles.y), rz: THREE.MathUtils.radToDeg(angles.z),
      }};
      api.addObject!(definition); return definition.id;
    },
    removeObject(id) {
      if (id === VIDEO_ID) { api.setVideo!(null); return; }
      restoreBase(); const item = added.get(id); if (!item) return;
      const entries = registry(), parentId = entries.get(id)?.info.parentId ?? null;
      // Removing a container dissolves it; its existing scene objects stay alive.
      const owned = (entryId: string) => item.definition.kind === 'vial' && entryId.startsWith(`${id}/`);
      for (const entry of entries.values()) {
        if (!owned(entry.info.id) && (entry.info.parentId === id || (entry.info.parentId && owned(entry.info.parentId)))) hierarchy.move(entry.info.id, parentId);
      }
      // Native bottle layers belong to the asset, even if dragged out in the editor.
      for (const entry of entries.values()) if (owned(entry.info.id)) {
        hierarchy.forget(entry.info.id); item.root.object.add(entry.object);
      }
      item.root.object.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        const clone = clones.get(object); if (!clone) return;
        (Array.isArray(clone.edited) ? clone.edited : [clone.edited]).forEach(material => material.dispose());
        object.material = clone.original; clones.delete(object);
      });
      hierarchy.forget(id); item.root.dispose(); added.delete(id); changed();
    },
    setSolo(id) {
      restoreBase(); soloId = id;
      outline.visible = false; axes.visible = false; pathGuide.visible = false;
      wake();
    },
    setHidden(ids) {
      restoreBase(); hidden = new Set(ids);
      outline.visible = false; axes.visible = false; pathGuide.visible = false;
      wake();
    },
    setEnabled(value) {
      if (enabled === value) return;
      restoreBase(); enabled = value; gizmo?.select(value ? gizmoId : null, gizmoMode);
      videoRuntime.enable(value);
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
    objects: () => [...registry().values()].map(entry => entry.info).concat(videoRuntime.get() ? [{ id: VIDEO_ID, name: videoRuntime.get()!.name, depth: 0, channels: [], parentId: null, video: true, added: true }] : []),
    configure(project) { restoreBase(); player.setProject(project); wake(); },
    highlight(id) { highlighted = enabled ? id : null; if (!highlighted) outline.visible = false; wake(); },
    preview(clipId, targetId, progress) { if (!enabled) return; player.preview = { clipId, targetId, progress }; wake(); },
    clearPreview() { player.preview = null; pathGuide.visible = false; wake(); },
    emit(name) {
      if (pageRuntime?.enabled) (pageRuntime.playback ?? pageRuntime.player).emit(name, performance.now());
      if (!enabled) return;
      // A real scene interaction takes over from the editor's temporary preview.
      player.preview = null; pathGuide.visible = false;
      eventListeners.forEach(listener => listener(name));
      if (playback) playback.emit(name, performance.now()); else player.emit(name, performance.now()); wake();
    },
    onEvent(listener) { eventListeners.add(listener); return () => { eventListeners.delete(listener); }; },
    setProgress(name, progress) { if (pageRuntime?.enabled) (pageRuntime.playback ?? pageRuntime.player).setProgress(name, progress); if (!enabled) return; if (playback) playback.setProgress(name, progress); else player.setProgress(name, progress); wake(); },
  };
  const event = (event: Event) => { const detail = (event as CustomEvent).detail; if (detail && typeof detail.name === 'string') api.emit(detail.name); };
  const progress = (event: Event) => { const detail = (event as CustomEvent).detail; if (detail && typeof detail.name === 'string' && typeof detail.value === 'number') api.setProgress(detail.name, detail.value); };
  window.addEventListener(SCENE_EVENT, event); window.addEventListener(SCENE_PROGRESS, progress);
  // Scroll capture also observes nested overflow containers used in the page editor.
  const onScroll = (event: Event) => {
    if (!enabled || videoRuntime.active() || isSceneEditorScroll(event)) return;
    const needsScroll = playback ? playback.usesScroll?.() ?? true : player.project.bindings.some(binding => binding.enabled && binding.driver === 'scroll');
    if (needsScroll) wake();
  };
  window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', wake);
  return {
    api, restoreBase,
    videoActive: videoRuntime.active,
    getPin: () => pin,
    renderPinned(render: () => void) {
      if (!pin) { render(); return; }
      const saved: [THREE.Object3D, boolean][] = [];
      for (const root of scene.children) {
        if (root instanceof THREE.Light || root instanceof THREE.Camera || root === outline || root === pathGuide || root === axes || root === gizmo?.helper || root === gizmo?.parent) continue;
        const containsTarget = pin.targets.some(target => { for (let node: THREE.Object3D | null = target; node; node = node.parent) if (node === root) return true; return false; });
        if (!containsTarget) { saved.push([root, root.visible]); root.visible = false; }
      }
      try { render(); } finally { saved.forEach(([object, visible]) => { object.visible = visible; }); }
    },
    prepare(now: number, reduced = false) {
      restoreBase();
      videoRuntime.enable(enabled);
      if (videoRuntime.active()) { pending = {}; pin = null; playbackGuide = undefined; return; }
      if (enabled && playback) {
        const evaluation = playback.evaluate(now, reduced);
        pending = evaluation.values;
        playbackGuide = evaluation.guide;
        const objects = evaluation.pin ? registry() : undefined;
        pin = evaluation.pin ? { viewport: evaluation.pin.viewport, targets: evaluation.pin.targetIds.flatMap(id => { const target = objects!.get(id)?.object; return target ? [target] : []; }) } : null;
      } else pending = enabled ? player.evaluate(now, anchors(), reduced) : {};
      if (pin && (hidden.size || soloId)) {
        const objects = registry(), masked = new Set([...hidden].map(id => objects.get(id)?.object));
        const solo = soloId ? objects.get(soloId)?.object : undefined;
        const targets = pin.targets.filter(target => {
          if (solo) return related(target, solo);
          for (let node: THREE.Object3D | null = target; node; node = node.parent) if (masked.has(node)) return false;
          return true;
        });
        pin = targets.length ? { ...pin, targets } : null;
      }
      particleSettings.speed = pending.particles?.speed ?? 1;
      particleSettings.density = pending.particles?.density ?? 100;
      particleSettings.particleSize = pending.particles?.particleSize ?? 1;
    },
    apply() {
      if (!enabled) return;
      if (videoRuntime.active()) { const reset = videoRuntime.apply(); if (reset) restore.push(reset); return; }
      if (!highlighted && !axesTarget && !gizmoId && !cameraViews.size && !hidden.size && !soloId && Object.keys(pending).length === 0) { outline.visible = false; pathGuide.visible = false; axes.visible = false; return; }
      const objects = registry();
      const solo = soloId ? objects.get(soloId)?.object : undefined;
      const preview = player.preview;
      const previewTarget = playbackGuide ? objects.get(playbackGuide.targetId)?.object : preview ? objects.get(preview.targetId)?.object : undefined;
      const path = playbackGuide?.path ?? (preview ? player.project.clips.find(clip => clip.id === preview.clipId)?.path : undefined);
      if (previewTarget) guideOrigin.copy(previewTarget.position);
      for (const [id, view] of cameraViews) {
        const camera = objects.get(id)?.object;
        if (camera instanceof THREE.PerspectiveCamera) restore.push(applyCameraView(camera, view));
      }
      const gizmoObject = gizmoId ? objects.get(gizmoId)?.object : undefined;
      if (gizmoObject) { gizmoBase.position.copy(gizmoObject.position); gizmoBase.rotation.copy(gizmoObject.rotation); }
      for (const [id, values] of Object.entries(pending)) {
        const entry = objects.get(id);
        if (entry) {
          if (entry.settings) {
            const settings = entry.settings;
            const next: ObjectSettings = {};
            for (const field of settings.fields) if (field.channel && values[field.channel] !== undefined) next[field.key] = field.type === 'boolean' ? values[field.channel]! >= .5 : field.type === 'number' ? Math.min(field.max, Math.max(field.min, values[field.channel]!)) : values[field.channel]!;
            if (Object.keys(next).length) { const before = settings.read(); restore.push(() => settings.write(before)); settings.write(next); }
          }
          apply(entry.object, Object.fromEntries(Object.entries(values).filter(([key]) => entry.info.channels.includes(key as Property))));
        }
      }
      if (gizmoObject && gizmo && !(gizmoObject instanceof THREE.Camera)) {
        if (!pending[gizmoId!]) apply(gizmoObject, {});
        gizmo.sync(gizmoObject, gizmoBase);
      }
      for (const id of hidden) {
        const object = objects.get(id)?.object;
        if (object && !(solo && related(object, solo))) { const visible = object.visible; restore.push(() => { object.visible = visible; }); object.visible = false; }
      }
      if (solo) {
        // Ancestors must remain traversable, but a mesh ancestor must not draw.
        // Layers hide its own geometry without hiding the selected descendant.
        for (let node: THREE.Object3D | null = solo; node && node !== scene; node = node.parent) {
          const object = node, visible = object.visible;
          restore.push(() => { object.visible = visible; }); object.visible = true;
        }
        scene.traverse(object => {
          if (within(object, solo) || object === outline || object === axes || object === pathGuide || (gizmo && (within(object, gizmo.helper) || within(object, gizmo.parent)))) return;
          // Preserve scene lighting and cameras so the isolated surface stays readable.
          if (!(object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points || object instanceof THREE.Sprite)) return;
          const mask = object.layers.mask;
          restore.push(() => { object.layers.mask = mask; }); object.layers.mask = 0;
        });
      }
      const inspectable = (object: THREE.Object3D) => visibleInScene(object) && (!solo || within(object, solo));
      if (gizmo) gizmo.setVisible(Boolean(gizmoObject && inspectable(gizmoObject) && !(gizmoObject instanceof THREE.Camera)));
      const candidateAxis = axesTarget ? objects.get(axesTarget)?.object : undefined;
      const axisObject = candidateAxis && inspectable(candidateAxis) ? candidateAxis : undefined;
      axes.visible = Boolean(axisObject && !(axisObject instanceof THREE.Camera) && !gizmoId);
      if (axisObject) {
        axisObject.updateWorldMatrix(true, true);
        box.setFromObject(axisObject);
        if (box.isEmpty()) axisObject.getWorldPosition(axes.position); else box.getCenter(axes.position);
        scene.worldToLocal(axes.position);
        axisObject.getWorldQuaternion(axes.quaternion);
        axes.quaternion.premultiply(scene.getWorldQuaternion(new THREE.Quaternion()).invert());
      }
      pathGuide.visible = Boolean(path && previewTarget && inspectable(previewTarget));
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
      if (target && !(target instanceof THREE.Camera) && inspectable(target)) {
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
    isRunning: (now: number) => enabled && !videoRuntime.active() && (playback ? playback.isRunning(now) : player.isRunning(now)),
    dispose() {
      restoreBase(); videoRuntime.dispose(); pageRuntime?.playback?.reset(); pageRuntime = null;
      objectListeners.clear(); hierarchy.dispose(); added.forEach(item => item.root.dispose()); added.clear();
      eventListeners.clear();
      gizmo?.dispose(); transformListeners.clear(); cameraViews.clear(); playback?.reset(); axes.removeFromParent(); axes.geometry.dispose(); (axes.material as THREE.Material).dispose();
      window.removeEventListener(SCENE_EVENT, event); window.removeEventListener(SCENE_PROGRESS, progress);
      window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', wake);
      pathGuide.removeFromParent(); pathGuide.geometry.dispose(); pathGuide.material.dispose();
      outline.removeFromParent(); outline.geometry.dispose(); (outline.material as THREE.Material).dispose();
      clones.forEach(({ original, edited }, mesh) => { const current = Array.isArray(edited) ? edited : [edited]; current.forEach(material => material.dispose()); mesh.material = original; });
      clones.clear();
    },
  };
}
