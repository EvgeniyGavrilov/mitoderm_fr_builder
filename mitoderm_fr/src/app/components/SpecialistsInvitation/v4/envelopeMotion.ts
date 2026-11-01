import { Quaternion, type Object3D } from "three";

const smooth = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
const facingCamera = new Quaternion();

/** Pocket-local extraction → forward clearance → world-aligned settling. */
export function envelopePose(progress: number) {
  const opening = smooth(progress / 0.28);
  const settle = smooth((progress - 0.76) / 0.24);
  return {
    flap: opening * Math.PI,
    // Fold towards the viewer first; return the hinge to the back rim only
    // once the whole flap is above the pocket, before extracting the card.
    hingeZ: 0.20 - 0.29 * smooth((opening - 0.5) / 0.5),
    cardScaleY: 0.54 + 0.46 * settle,
    // The lower edge must clear y=1.4 before any forward movement starts.
    cardY: 2.9 * smooth((progress - 0.30) / 0.28) * (1 - settle),
    cardZ: 0.02 + 1.38 * smooth((progress - 0.60) / 0.14),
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
