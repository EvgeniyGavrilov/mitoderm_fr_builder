import { MathUtils, Plane, Quaternion, Raycaster, Vector2, Vector3, type Mesh, type PerspectiveCamera } from "three";
type Rect = { left: number; top: number; width: number; height: number };

/** Match the front of the box to the DOM border box in the actual canvas viewport. */
export function matchCardToForm(card: Mesh, camera: PerspectiveCamera, viewport: Rect, form: Rect, blend: number) {
  // Use the measured form's aspect ratio even while the card is inside the pocket.
  // The pose supplies the height scale; width follows it uniformly throughout.
  if (form.width > 0 && form.height > 0) card.scale.x = card.scale.y * 4.3 / 3.45 * form.width / form.height;
  if (!card.parent || !viewport.width || !viewport.height || !form.width || !form.height || blend <= 0) return;
  camera.updateMatrixWorld(true);
  const direction = camera.getWorldDirection(new Vector3());
  const plane = new Plane().setFromNormalAndCoplanarPoint(direction, new Vector3(0, 0, 1.4));
  const ray = new Raycaster();
  const point = (x: number, y: number) => {
    ray.setFromCamera(new Vector2((x - viewport.left) / viewport.width * 2 - 1, 1 - (y - viewport.top) / viewport.height * 2), camera);
    return ray.ray.intersectPlane(plane, new Vector3());
  };
  const topLeft = point(form.left, form.top), bottomRight = point(form.left + form.width, form.top + form.height);
  const topRight = point(form.left + form.width, form.top);
  if (!topLeft || !bottomRight || !topRight) return;
  const target = topLeft.clone().lerp(bottomRight, 0.5).addScaledVector(direction, 0.0125);
  card.parent.updateMatrixWorld(true);
  const position = card.getWorldPosition(new Vector3()).lerp(target, blend);
  const orientation = card.getWorldQuaternion(new Quaternion()).slerp(camera.quaternion, blend);
  card.position.copy(card.parent.worldToLocal(position));
  card.quaternion.copy(card.parent.getWorldQuaternion(new Quaternion()).invert().multiply(orientation));
  card.scale.y = MathUtils.lerp(card.scale.y, topRight.distanceTo(bottomRight) / 4.3, blend);
  card.scale.x = card.scale.y * 4.3 / 3.45 * form.width / form.height;
}
