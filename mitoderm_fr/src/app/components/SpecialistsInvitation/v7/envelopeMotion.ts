import { Quaternion, type Object3D } from "three";

const smooth = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
const facingCamera = new Quaternion();
// Lower card edge must clear the entire opened flap (top y=3.13), not only the pocket.
export const CARD_EXTRACTION_HEIGHT = 4.45;

/** Pocket-local extraction → forward clearance → world-aligned settling. */
export function envelopePose(progress: number) {
  const opening = smooth(progress / 0.28);
  const settle = smooth((progress - 0.76) / 0.24);
  return {
    flap: opening * Math.PI,
    // The hinge is a fixed part of the body. Only its rotation is animated.
    hingeZ: 0,
    cardScaleY: 0.54 + 0.46 * settle,
    // Clear the fixed open flap (y=3.13) before any forward movement starts.
    cardY: CARD_EXTRACTION_HEIGHT * smooth((progress - 0.30) / 0.28) * (1 - settle),
    cardZ: -0.02 + 1.42 * smooth((progress - 0.60) / 0.14),
    envelopeY: settle === 0 ? 0 : -1.05 * settle,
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
  cardFrame.position.copy(envelope.position).multiplyScalar(1 - pose.settle);
  cardFrame.quaternion.copy(envelope.quaternion).slerp(facingCamera, pose.settle);
  card.position.set(0, pose.cardY, pose.cardZ);
  card.rotation.set(0, 0, 0);
  card.scale.y = pose.cardScaleY;
}
