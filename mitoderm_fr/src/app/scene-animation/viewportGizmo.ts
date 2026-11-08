import * as THREE from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import type { Values } from './model';
export type GizmoMode = 'translate' | 'rotate';
export function transformOffsets(base: THREE.Object3D, pose: THREE.Object3D): Values {
  return { x: pose.position.x - base.position.x, y: pose.position.y - base.position.y, z: pose.position.z - base.position.z,
    rx: THREE.MathUtils.radToDeg(pose.rotation.x - base.rotation.x), ry: THREE.MathUtils.radToDeg(pose.rotation.y - base.rotation.y), rz: THREE.MathUtils.radToDeg(pose.rotation.z - base.rotation.z) };
}
/** Manipulate a proxy, so procedural scene code never overwrites the pointer gesture. */
export function createViewportGizmo(scene: THREE.Scene, camera: THREE.Camera, canvas: HTMLCanvasElement, wake: () => void, commit: (id: string, values: Values) => void) {
  const originalPointerEvents = canvas.style.pointerEvents, originalTouchAction = canvas.style.touchAction;
  const controls = new TransformControls(camera, canvas), helper = controls.getHelper();
  const parent = new THREE.Group(), proxy = new THREE.Object3D(), base = new THREE.Object3D(); parent.matrixAutoUpdate = false; parent.add(proxy); scene.add(parent, helper);
  let id: string | null = null, dragging = false, edited = false;
  function end() { if (dragging && edited && id) commit(id, transformOffsets(base, proxy)); dragging = false; edited = false; wake(); }
  controls.addEventListener('mouseDown', () => { dragging = true; edited = false; wake(); });
  controls.addEventListener('objectChange', () => { edited = true; wake(); });
  controls.addEventListener('mouseUp', end); controls.addEventListener('change', wake);
  const cancel = () => { dragging = false; edited = false; controls.reset(); controls.dragging = false; wake(); };
  canvas.addEventListener('pointercancel', cancel); window.addEventListener('blur', cancel);
  function select(next: string | null, mode: GizmoMode) {
    if (next !== id) { cancel(); controls.detach(); id = next; }
    controls.setMode(mode); controls.setSpace(mode === 'rotate' ? 'local' : 'world');
    if (next) { controls.attach(proxy); canvas.style.pointerEvents = 'auto'; canvas.style.touchAction = 'none'; canvas.dataset.sceneManipulation = 'true'; }
    else { controls.detach(); canvas.style.pointerEvents = originalPointerEvents; canvas.style.touchAction = originalTouchAction; delete canvas.dataset.sceneManipulation; }
    controls.enabled = Boolean(next); wake();
  }
  select(null, 'translate');
  return {
    helper, parent, select, setVisible(visible: boolean) { controls.enabled = visible && Boolean(id); helper.visible = visible; if (!visible && dragging) cancel(); canvas.style.pointerEvents = visible ? 'auto' : originalPointerEvents; canvas.style.touchAction = visible ? 'none' : originalTouchAction; }, get dragging() { return dragging; },
    sync(object: THREE.Object3D, baseline: THREE.Object3D) {
      if (!dragging) {
        base.position.copy(baseline.position); base.rotation.copy(baseline.rotation);
        proxy.position.copy(object.position); proxy.rotation.copy(object.rotation); proxy.scale.copy(object.scale);
        scene.updateWorldMatrix(true, false); object.parent?.updateWorldMatrix(true, false);
        parent.matrix.copy(scene.matrixWorld).invert().multiply(object.parent?.matrixWorld ?? new THREE.Matrix4());
      } else {
        object.position.copy(proxy.position); object.rotation.copy(proxy.rotation);
      }
      parent.updateWorldMatrix(true, true);
    },
    dispose() { select(null, 'translate'); canvas.removeEventListener('pointercancel', cancel); window.removeEventListener('blur', cancel); controls.dispose(); helper.removeFromParent(); parent.removeFromParent(); canvas.style.touchAction = originalTouchAction; },
  };
}
