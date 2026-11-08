import { expect, it } from 'vitest';
import * as THREE from 'three';
import { applyCameraView, cameraFaces, moveCameraPoint, projectCameraPoint, validateCameraView, type CameraFace } from './cameraView';
import { createSceneBridge } from './sceneBridge';
it('round-trips all six projections while preserving the depth coordinate', () => {
  for (const face of Object.keys(cameraFaces) as CameraFace[]) {
    const point: [number, number, number] = [3, -4, 8];
    const projected = projectCameraPoint(point, face, 20);
    const next = moveCameraPoint(point, face, 20, ...projected as [number, number]);
    point.forEach((n, index) => expect(next[index]).toBeCloseTo(n));
    const dragged = moveCameraPoint(point, face, 20, 70, 40), depth = [0, 1, 2].find(n => !cameraFaces[face].axes.some(a => a === n))!;
    expect(dragged[depth]).toBe(point[depth]);
  }
});
it('aims in world coordinates and restores procedural pose and projection', () => {
  const parent = new THREE.Group(), camera = new THREE.PerspectiveCamera(36, 2, .1, 60); parent.position.set(5, 2, -1); parent.rotation.y = .3; parent.add(camera);
  camera.position.set(0, 1, 10); camera.setViewOffset(1000, 500, 20, 30, 900, 400); camera.zoom = 1.2;
  const position = camera.position.clone(), rotation = camera.quaternion.clone(), offset = { ...camera.view };
  const undo = applyCameraView(camera, { position: [4, 8, 9], target: [0, 0, 0], fov: 60, near: .2, far: 300 });
  expect(camera.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(4, 8, 9))).toBeLessThan(1e-8);
  expect(camera.getWorldDirection(new THREE.Vector3()).dot(new THREE.Vector3(-4, -8, -9).normalize())).toBeCloseTo(1);
  expect(camera.view?.enabled).toBe(false); undo();
  expect(camera.position).toEqual(position); expect(camera.quaternion.toArray()).toEqual(rotation.toArray()); expect(camera.view).toEqual(offset); expect(camera.zoom).toBe(1.2); expect(camera.fov).toBe(36);
});
it('does not accumulate manual camera changes, restores auto on disable, and skips camera hover boxes', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(); scene.add(camera); camera.position.z = 10;
  const bridge = createSceneBridge(scene, [{ id: 'camera', name: 'Камера', object: camera }], () => {}, { speed: 1, density: 100, particleSize: 1 });
  bridge.api.setCameraView!('camera', { position: [3, 5, 8], target: [0, 0, 0], fov: 50, near: .1, far: 100 }); bridge.api.highlight('camera');
  for (let i = 0; i < 3; i++) { bridge.prepare(i); camera.position.z = 10 + i; bridge.apply(); expect(camera.position.toArray()).toEqual([3, 5, 8]); }
  expect(scene.children.find(o => o instanceof THREE.Box3Helper)?.visible).toBe(false);
  bridge.api.setEnabled(false); expect(camera.position.toArray()).toEqual([0, 0, 12]);
  bridge.api.setEnabled(true); bridge.prepare(4); bridge.apply(); expect(camera.position.x).toBe(3);
  bridge.api.setCameraView!('camera', null); expect(camera.position.x).toBe(0); bridge.dispose();
});
it('rejects coincident camera/target and invalid clipping planes before applying', () => {
  const view = { position: [0, 0, 5] as [number, number, number], target: [0, 0, 0] as [number, number, number], fov: 45, near: .1, far: 100 };
  expect(() => validateCameraView({ ...view, target: view.position })).toThrow();
  expect(() => validateCameraView({ ...view, near: 101 })).toThrow();
  expect(() => validateCameraView({ ...view, fov: NaN })).toThrow();
});

it('adds animation offsets to a manual camera pose without accumulating them', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(); scene.add(camera); camera.position.z = 10;
  const bridge = createSceneBridge(scene, [{ id: 'camera', name: 'Камера', object: camera }], () => {}, { speed: 1, density: 100, particleSize: 1 });
  bridge.api.setCameraView!('camera', { position: [3, 5, 8], target: [0, 0, 0], fov: 50, near: .1, far: 100 });
  let progress = .5;
  bridge.api.setPlayback!({ evaluate: () => ({ values: { camera: { z: 6 * progress } } }), reset() {}, emit() {}, setProgress() {}, isRunning: () => false });
  for (let i = 0; i < 3; i++) { bridge.prepare(i); bridge.apply(); expect(camera.position.toArray()).toEqual([3, 5, 11]); }
  progress = 1; bridge.prepare(4); bridge.apply(); expect(camera.position.z).toBe(14);
  bridge.dispose(); expect(camera.position.toArray()).toEqual([0, 0, 10]);
});
