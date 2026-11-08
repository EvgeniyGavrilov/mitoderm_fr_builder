import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
const instances = vi.hoisted(() => [] as any[]);
vi.mock('three/addons/controls/TransformControls.js', async () => {
  const THREE = await import('three');
  return { TransformControls: class extends THREE.EventDispatcher {
    object?: THREE.Object3D; helper = new THREE.Group(); enabled = false; dragging = false;
    constructor(_camera: unknown, canvas: HTMLCanvasElement) { super(); instances.push(this); canvas.style.touchAction = 'none'; }
    getHelper() { return this.helper; } attach(o: THREE.Object3D) { this.object = o; } detach() { this.object = undefined; }
    setMode() {} setSpace() {} reset() {} dispose = vi.fn();
  } };
});
import { createViewportGizmo } from './viewportGizmo';
it('edits a proxy, preserves procedural baseline and commits local offsets only once', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), parent = new THREE.Group(), object = new THREE.Object3D(); scene.add(parent); parent.position.x = 9; parent.add(object); object.position.x = 2;
  const canvas = document.createElement('canvas'); canvas.style.pointerEvents = 'none'; canvas.style.touchAction = 'pan-y';
  const commit = vi.fn(), gizmo = createViewportGizmo(scene, camera, canvas, vi.fn(), commit), controls = instances.at(-1);
  gizmo.select('object', 'translate'); gizmo.sync(object, object.clone());
  expect(controls.object).not.toBe(object);
  expect(controls.object.getWorldPosition(new THREE.Vector3()).x).toBe(11);
  controls.dispatchEvent({ type: 'mouseDown' }); controls.object.position.x = 5; controls.object.rotation.y = Math.PI / 2; controls.dispatchEvent({ type: 'objectChange' });
  object.position.x = 2; gizmo.sync(object, object.clone()); expect(object.position.x).toBe(5);
  expect(commit).not.toHaveBeenCalled(); controls.dispatchEvent({ type: 'mouseUp' });
  expect(commit).toHaveBeenCalledOnce(); expect(commit).toHaveBeenCalledWith('object', expect.objectContaining({ x: 3, ry: 90 }));
  gizmo.dispose(); expect(canvas.style.pointerEvents).toBe('none'); expect(canvas.style.touchAction).toBe('pan-y'); expect(controls.dispose).toHaveBeenCalled(); expect(scene.children).toEqual([parent]);
});
it('cancels interrupted gestures without committing and removes helpers on dispose', () => {
  const scene = new THREE.Scene(), canvas = document.createElement('canvas'), commit = vi.fn();
  const gizmo = createViewportGizmo(scene, new THREE.PerspectiveCamera(), canvas, vi.fn(), commit), controls = instances.at(-1);
  gizmo.select('a', 'rotate'); controls.dispatchEvent({ type: 'mouseDown' }); controls.dispatchEvent({ type: 'objectChange' });
  canvas.dispatchEvent(new Event('pointercancel')); controls.dispatchEvent({ type: 'mouseUp' }); expect(commit).not.toHaveBeenCalled();
  expect(gizmo.dragging).toBe(false); gizmo.dispose(); expect(scene.children).toHaveLength(0);
});
