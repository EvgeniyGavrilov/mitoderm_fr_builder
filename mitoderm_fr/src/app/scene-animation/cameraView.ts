import * as THREE from 'three';
export type Point3 = [number, number, number];
export interface CameraView { position: Point3; target: Point3; fov: number; near: number; far: number }
export const cameraFaces = {
  front: { label: 'Спереди', axes: [0, 1], signs: [1, 1] },
  back: { label: 'Сзади', axes: [0, 1], signs: [-1, 1] },
  top: { label: 'Сверху', axes: [0, 2], signs: [1, -1] },
  bottom: { label: 'Снизу', axes: [0, 2], signs: [1, 1] },
  right: { label: 'Справа', axes: [2, 1], signs: [-1, 1] },
  left: { label: 'Слева', axes: [2, 1], signs: [1, 1] },
} as const;
export type CameraFace = keyof typeof cameraFaces;
export function projectCameraPoint(point: Point3, face: CameraFace, radius: number) {
  const { axes, signs } = cameraFaces[face];
  return [50 + point[axes[0]] * signs[0] / radius * 45, 50 - point[axes[1]] * signs[1] / radius * 45];
}
export function moveCameraPoint(point: Point3, face: CameraFace, radius: number, x: number, y: number): Point3 {
  const result: Point3 = [...point], { axes, signs } = cameraFaces[face];
  result[axes[0]] = (x - 50) / 45 * radius * signs[0]; result[axes[1]] = (50 - y) / 45 * radius * signs[1]; return result;
}
export function validateCameraView(value: CameraView): CameraView {
  if (!value || ![value.position, value.target].every(p => Array.isArray(p) && p.length === 3 && p.every(n => Number.isFinite(n) && Math.abs(n) <= 10000))
    || !Number.isFinite(value.fov) || value.fov < 1 || value.fov > 150 || !Number.isFinite(value.near) || value.near < .001
    || !Number.isFinite(value.far) || value.far <= value.near || value.far > 100000
    || new THREE.Vector3(...value.position).distanceToSquared(new THREE.Vector3(...value.target)) < 1e-8) throw new Error('Положение и цель должны различаться; ближняя граница должна быть меньше дальней.');
  return { ...value, position: [...value.position], target: [...value.target] };
}
export function readCameraView(camera: THREE.PerspectiveCamera): CameraView {
  const position = camera.getWorldPosition(new THREE.Vector3());
  const target = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(Math.max(1, position.length())).add(position);
  return { position: position.toArray(), target: target.toArray(), fov: camera.fov, near: camera.near, far: camera.far };
}
/** Restore before procedural scene code; manual framing must not mutate its baseline. */
export function applyCameraView(camera: THREE.PerspectiveCamera, view: CameraView): () => void {
  const position = camera.position.clone(), quaternion = camera.quaternion.clone();
  const { fov, near, far, zoom } = camera, offset = camera.view ? { ...camera.view } : null;
  camera.position.set(...view.position); camera.parent?.worldToLocal(camera.position);
  camera.lookAt(...view.target); camera.fov = view.fov; camera.near = view.near; camera.far = view.far; camera.zoom = 1;
  camera.clearViewOffset(); camera.updateProjectionMatrix();
  return () => { camera.position.copy(position); camera.quaternion.copy(quaternion); Object.assign(camera, { fov, near, far, zoom, view: offset }); camera.updateProjectionMatrix(); };
}
