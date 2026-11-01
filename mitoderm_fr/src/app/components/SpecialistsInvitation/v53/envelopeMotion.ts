import { Quaternion, Mesh, Vector3, type PerspectiveCamera, type Object3D } from "three";

const smooth = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
const facingCamera = new Quaternion();
// Fallback until a viewport is measured; runtime uses exactly six CSS pixels.
export const CARD_EXTRACTION_HEIGHT = 1.4 + 2.15 * 0.54 + 0.06;
export const CAMERA_RETREAT_DISTANCE = 0;
export const CARD_APPROACH_START = 0.55;

/** Lift the lower card edge six screen pixels above the flap's fixed base. */
export function getCardExtractionHeight(camera: PerspectiveCamera, viewportHeight: number) {
  if (viewportHeight <= 0) return CARD_EXTRACTION_HEIGHT;
  camera.updateMatrixWorld(true);
  const base = new Vector3(0, 1.4, -0.02).project(camera);
  const ray = new Vector3(base.x, base.y + 12 / viewportHeight, base.z).unproject(camera).sub(camera.position);
  const upper = ray.multiplyScalar((-0.02 - camera.position.z) / ray.z).add(camera.position);
  return upper.y + 2.15 * 0.54;
}

/** Pocket-local extraction → forward clearance → world-aligned settling. */
export function envelopePose(progress: number, extractionHeight = CARD_EXTRACTION_HEIGHT) {
  const opening = smooth(progress / 0.28);
  const settle = smooth((progress - 0.70) / 0.30);
  return {
    flap: Math.PI / 15 + opening * (Math.PI - Math.PI / 15),
    // The hinge is a fixed part of the body. Only its rotation is animated.
    hingeZ: 0,
    cardScaleY: 0.54 + 0.46 * settle,
    // Overlap the last part of the lift with approach, and start descending
    // halfway through approach instead of stopping between separate phases.
    cardY: extractionHeight * smooth((progress - 0.30) / 0.25) * (1 - settle),
    cardZ: -0.02 + 1.42 * smooth((progress - CARD_APPROACH_START) / 0.30),
    cameraRetreat: CAMERA_RETREAT_DISTANCE * smooth((progress - 0.30) / 0.25) * (1 - settle),
    envelopeY: 0,
    cardFrameY: -1.05 * settle * (1 - settle),
    settle,
  };
}

/** Share the pocket's coordinate frame until the card is completely in front. */
export function applyEnvelopePose(
  envelope: Object3D, hinge: Object3D, cardFrame: Object3D, card: Object3D,
  pose: ReturnType<typeof envelopePose>,
) {
  hinge.rotation.x = -pose.flap;
  hinge.position.z = pose.hingeZ;
  envelope.position.y = pose.envelopeY;
  envelope.visible = true;
  cardFrame.position.copy(envelope.position).multiplyScalar(1 - pose.settle);
  cardFrame.position.y = pose.cardFrameY;
  cardFrame.quaternion.copy(envelope.quaternion).slerp(facingCamera, pose.settle);
  card.position.set(0, pose.cardY, pose.cardZ);
  card.rotation.set(0, 0, 0);
  card.scale.y = pose.cardScaleY;
  // The extracted display card must not leave a rectangular shadow on the envelope.
  if (card instanceof Mesh) card.castShadow = pose.settle === 0;
}


/** Composite the card into the flat pocket, then restore 3D depth after extraction. */
export function updateCardOcclusion(card: Mesh, progress: number, hinge: Object3D) {
  const opened = progress >= 0.28;
  // The opened flap belongs behind the emerging card, while the front pocket
  // panels still cover it. Keep the closed flap on top until opening completes.
  hinge.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.renderOrder = opened ? 1.25 : 5;
    const surfaces = Array.isArray(object.material) ? object.material : [object.material];
    for (const surface of surfaces) surface.depthWrite = !opened;
  });
  const extracted = progress >= CARD_APPROACH_START;
  card.renderOrder = extracted ? 6 : 1.5;
  const materials = Array.isArray(card.material) ? card.material : [card.material];
  for (const material of materials) {
    material.depthTest = extracted;
    material.depthWrite = extracted;
  }
}
