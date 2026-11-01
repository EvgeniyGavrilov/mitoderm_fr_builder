import { expect, it } from "vitest";
import * as THREE from "three";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { applyEnvelopePose, CAMERA_RETREAT_DISTANCE, CARD_EXTRACTION_HEIGHT, getCardExtractionHeight, envelopePose } from "./envelopeMotion";

it("starts with the flap slightly ajar and opens continuously to the existing final angle", () => {
  const initial = envelopePose(0);
  expect(initial.flap).toBeCloseTo(Math.PI / 15);
  expect(initial.cardY).toBe(0);
  expect(envelopePose(0.0001).flap - initial.flap).toBeLessThan(0.001);
  let previous = initial.flap;
  for (let step = 1; step <= 100; step++) {
    const angle = envelopePose(step / 100).flap;
    expect(angle).toBeGreaterThanOrEqual(previous); expect(angle).toBeLessThanOrEqual(Math.PI);
    previous = angle;
  }
  expect(envelopePose(1).flap).toBe(Math.PI);
});

it("reduces the lift and camera retreat while retaining clearance above the flap base", () => {
  expect(CARD_EXTRACTION_HEIGHT).toBeLessThan(4.45);
  expect(CAMERA_RETREAT_DISTANCE).toBeLessThan(6.6);
  const pose = envelopePose(0.6);
  expect(pose.cardY - 4.3 * pose.cardScaleY / 2).toBeGreaterThan(1.4);
  expect(pose.flap).toBe(Math.PI);
});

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
    if (bottom <= 1.4 && pose.settle === 0) {
      for (const corner of corners) {
        expect(corner.x, `x at ${progress}`).toBeGreaterThan(-2.25);
        expect(corner.x, `x at ${progress}`).toBeLessThan(2.25);
        expect(corner.z, `back at ${progress}`).toBeGreaterThan(-0.075);
        expect(corner.z, `front at ${progress}`).toBeLessThan(0.13);
      }
      expect(bottom).toBeGreaterThan(-1.4);
    }
    if (pose.cardZ > 0.02 && pose.settle === 0) expect(bottom, `forward movement at ${progress}`).toBeGreaterThan(1.4);
    if (pose.settle > 0) expect(pose.cardZ).toBeGreaterThan(0.2);
  }
  card.geometry.dispose(); (card.material as THREE.Material).dispose();
});

it("overlaps ascent, approach and descent without a stationary handoff", () => {
  const beforeTop = envelopePose(0.54), top = envelopePose(0.55);
  expect(top.cardY).toBeGreaterThan(beforeTop.cardY);
  expect(envelopePose(0.56).cardZ).toBeGreaterThan(top.cardZ);
  const descending = envelopePose(0.74), previous = envelopePose(0.73);
  expect(descending.cardY).toBeLessThan(previous.cardY);
  expect(descending.cardZ).toBeGreaterThan(previous.cardZ);
  for (let step = 550; step < 990; step++) {
    const a = envelopePose(step / 1000), b = envelopePose((step + 1) / 1000);
    expect(Math.hypot(b.cardY - a.cardY, b.cardZ - a.cardZ)).toBeGreaterThan(0.00001);
    expect(a.flap).toBeLessThanOrEqual(Math.PI);
  }
  expect(envelopePose(1)).toMatchObject({ cardY: 0, cardZ: 1.4, cardScaleY: 1, settle: 1 });
});

it.each([[0, 0, 0], [-0.10, -0.13, -0.055]])("clears the flap base before moving forward and settles the card in front (rotation %s, %s, %s)", (x, y, z) => {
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
      expect(bottom).toBeGreaterThan(1.4);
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

it.each([320, 390, 768, 1024, 1440])("leaves exactly six screen pixels above the flap base at %spx", (width) => {
  for (const height of [600, 900]) {
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(0, 0.25, width < 768 ? 14 : 10.5); camera.lookAt(0, 0.15, 0);
    camera.position.z += envelopePose(0.55).cameraRetreat;
    const lift = getCardExtractionHeight(camera, height);
    const pose = envelopePose(0.55, lift);
    const base = new THREE.Vector3(0, 1.4, -0.02).project(camera);
    const bottom = new THREE.Vector3(0, pose.cardY - 4.3 * pose.cardScaleY / 2, -0.02).project(camera);
    expect((bottom.y - base.y) * height / 2).toBeCloseTo(6, 5);
  }
});

it("keeps the camera retreat small and smoothly returns it to its starting position", () => {
  expect(envelopePose(0).cameraRetreat).toBe(0);
  expect(envelopePose(1).cameraRetreat).toBe(0);
  let peak = 0;
  for (let i = 0; i <= 1000; i++) {
    const offset = envelopePose(i / 1000).cameraRetreat;
    expect(offset).toBeGreaterThanOrEqual(0);
    expect(offset).toBeLessThanOrEqual(1.2);
    peak = Math.max(peak, offset);
    if (i) expect(Math.abs(offset - envelopePose((i - 1) / 1000).cameraRetreat)).toBeLessThan(0.01);
  }
  expect(peak).toBe(0);
});

it("keeps the envelope visible during settling without flying it across the scene", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const frame = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, .025)); frame.add(card);
  for (const progress of [.72, .8, .9, 1]) {
    const pose = envelopePose(progress);
    applyEnvelopePose(envelope, hinge, frame, card, pose);
    expect(frame.position.y).toBeCloseTo(-1.05 * pose.settle * (1 - pose.settle));
    expect(envelope.visible).toBe(true);
  }
  expect(envelope.position.y).toBe(0);
  expect(envelope.visible).toBe(true);
  applyEnvelopePose(envelope, hinge, frame, card, envelopePose(0));
  expect(envelope.visible).toBe(true);
});

it("stops the paper shadow from projecting onto the envelope during final approach", () => {
  const envelope = new THREE.Group(), hinge = new THREE.Group(), frame = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); frame.add(card);
  for (const progress of [0, .4, .7]) {
    applyEnvelopePose(envelope, hinge, frame, card, envelopePose(progress));
    expect(card.castShadow).toBe(true);
  }
  for (const progress of [.71, .85, 1]) {
    applyEnvelopePose(envelope, hinge, frame, card, envelopePose(progress));
    expect(card.castShadow).toBe(false);
    expect(envelope.visible).toBe(true);
  }
});

it("keeps the envelope body and camera fixed throughout the card animation", () => {
  const envelope = new THREE.Group(), hinge = new THREE.Group(), frame = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); frame.add(card);
  const positions = [];
  for (let step = 0; step <= 100; step++) {
    const pose = envelopePose(step / 100);
    applyEnvelopePose(envelope, hinge, frame, card, pose);
    expect(envelope.position.toArray()).toEqual([0, 0, 0]);
    expect(envelope.visible).toBe(true);
    expect(pose.cameraRetreat).toBe(0);
    positions.push(card.position.clone());
  }
  expect(positions[0].distanceTo(positions[60])).toBeGreaterThan(1);
  expect(hinge.rotation.x).toBeCloseTo(-Math.PI);
});
