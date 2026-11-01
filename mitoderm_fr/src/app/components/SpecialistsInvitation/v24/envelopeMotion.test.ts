import { expect, it } from "vitest";
import * as THREE from "three";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { applyEnvelopePose, envelopePose } from "./envelopeMotion";

it.each([[0, 0, 0], [-0.10, -0.13, -0.055]])("keeps all card corners inside the pocket depth until its lower edge clears the opening (rotation %s, %s, %s)", (x, y, z) => {
  const envelope = new THREE.Group(); envelope.rotation.set(x, y, z);
  const hinge = new THREE.Group(); envelope.add(hinge);
  const frame = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, 0.025)); frame.add(card);
  for (let step = 0; step <= 740; step++) {
    const progress = step / 1000;
    const pose = envelopePose(progress);
    applyEnvelopePose(envelope, hinge, frame, card, pose);
    envelope.updateMatrixWorld(true); frame.updateMatrixWorld(true);
    const corners: THREE.Vector3[] = [];
    for (const x of [-1.725, 1.725]) for (const y of [-2.15, 2.15]) for (const z of [-0.0125, 0.0125]) {
      corners.push(envelope.worldToLocal(card.localToWorld(new THREE.Vector3(x, y, z))));
    }
    const bottom = Math.min(...corners.map((p) => p.y));
    if (bottom <= 1.4) {
      for (const corner of corners) {
        expect(corner.x, `x at ${progress}`).toBeGreaterThan(-2.25);
        expect(corner.x, `x at ${progress}`).toBeLessThan(2.25);
        expect(corner.z, `back at ${progress}`).toBeGreaterThan(-0.075);
        expect(corner.z, `front at ${progress}`).toBeLessThan(0.13);
      }
      expect(bottom).toBeGreaterThan(-1.4);
    }
    if (pose.cardZ > 0.02) expect(bottom, `forward movement at ${progress}`).toBeGreaterThan(1.4);
    if (pose.settle > 0) expect(pose.cardZ).toBe(1.4);
  }
  card.geometry.dispose(); (card.material as THREE.Material).dispose();
});

it("does not rotate, enlarge or lower the card during forward clearance", () => {
  for (const progress of [0.61, 0.66, 0.73]) {
    expect(envelopePose(progress)).toMatchObject({ cardY: 4.45, cardScaleY: 0.54, settle: 0, envelopeY: 0 });
  }
  expect(envelopePose(1)).toMatchObject({ cardY: 0, cardZ: 1.4, cardScaleY: 1, settle: 1 });
});

it.each([[0, 0, 0], [-0.10, -0.13, -0.055]])("clears the fixed opened flap before moving forward and settles the card in front (rotation %s, %s, %s)", (x, y, z) => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  envelope.rotation.set(x, y, z);
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  for (let step = 300; step <= 1000; step++) {
    const pose = envelopePose(step / 1000);
    applyEnvelopePose(envelope, hinge, frame, card, pose);
    envelope.updateMatrixWorld(true); frame.updateMatrixWorld(true);
    // Before moving forward, stay behind the flap. During the forward pass,
    // keep the entire card above it; during descent the card is wholly in front.
    if (pose.cardZ <= 0.02) {
      expect(pose.cardZ + 0.0125).toBeLessThan(0.20);
    } else if (pose.settle === 0) {
      const bottom = pose.cardY - 2.15 * pose.cardScaleY;
      expect(bottom).toBeGreaterThan(1.4 + 1.73);
    }
    if (pose.settle > 0) {
      for (const x of [-1.725, 1.725]) for (const y of [-2.15, 2.15]) {
        const vertex = envelope.worldToLocal(card.localToWorld(new THREE.Vector3(x, y, -0.0125)));
        expect(vertex.z).toBeGreaterThan(0.20); // in front of every front panel
      }
    }
  }
  expect(card.getWorldPosition(new THREE.Vector3()).toArray()).toEqual([0, 0, 1.4]);
  expect(card.getWorldQuaternion(new THREE.Quaternion()).angleTo(new THREE.Quaternion())).toBe(0);
});
