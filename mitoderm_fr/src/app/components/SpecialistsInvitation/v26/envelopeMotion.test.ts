import { expect, it } from "vitest";
import * as THREE from "three";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { applyEnvelopePose, envelopePose } from "./envelopeMotion";

it("lifts the card by exactly 1.5 of its extraction height and keeps the usual final pose", () => {
  const cardHeight = 4.3 * envelopePose(0).cardScaleY;
  for (const progress of [0.76]) {
    expect(envelopePose(progress).cardY).toBeCloseTo(cardHeight * 1.5, 10);
  }
  expect(envelopePose(1)).toMatchObject({ cardY: 0, cardZ: 1.4, cardScaleY: 1, envelopeY: -1.05 });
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
    if (pose.settle > 0) expect(pose.cardZ).toBeGreaterThan(0.2);
  }
  card.geometry.dispose(); (card.material as THREE.Material).dispose();
});

it("overlaps forward movement with ascent, then descends from the approach midpoint", () => {
  const start = envelopePose(0.52), rising = envelopePose(0.64), middle = envelopePose(0.76), falling = envelopePose(0.84);
  expect(start.cardY - 4.3 * start.cardScaleY / 2).toBeGreaterThan(1.4);
  expect(start.cardZ).toBeCloseTo(-0.02);
  expect(rising.cardY).toBeGreaterThan(start.cardY);
  expect(rising.cardZ).toBeGreaterThan(start.cardZ);
  expect(middle.cardY).toBeGreaterThan(rising.cardY);
  expect((middle.cardZ + 0.02) / 1.42).toBeCloseTo(0.5);
  expect(falling.cardY).toBeLessThan(middle.cardY);
  expect(falling.cardZ).toBeGreaterThan(middle.cardZ);
  for (let step = 0; step <= 1000; step++) expect(envelopePose(step / 1000).flap).toBeLessThanOrEqual(Math.PI);
});

it.each([[0, 0, 0], [-0.10, -0.13, -0.055]])("clears the pocket before moving forward and settles the card in front (rotation %s, %s, %s)", (x, y, z) => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  envelope.rotation.set(x, y, z);
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  for (let step = 300; step <= 1000; step++) {
    const pose = envelopePose(step / 1000);
    applyEnvelopePose(envelope, hinge, frame, card, pose);
    envelope.updateMatrixWorld(true); frame.updateMatrixWorld(true);
    // Before approaching, keep the card inside the pocket depth. During
    // approach it clears the pocket; descent happens in front of the body.
    if (pose.cardZ <= 0.02) {
      expect(pose.cardZ + 0.0125).toBeLessThan(0.20);
    } else if (pose.settle === 0 && pose.cardZ - 0.0125 <= 0.20) {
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

 it("keeps upward velocity through pocket exit and approaches without a slow start or late acceleration", () => {
  const dt = 0.001;
  const before = envelopePose(0.52 - dt), at = envelopePose(0.52), after = envelopePose(0.52 + dt);
  expect((at.cardY - before.cardY) / dt).toBeGreaterThan(1);
  expect((after.cardY - at.cardY) / dt).toBeGreaterThan(1);
  const earlySpeed = (envelopePose(0.54).cardZ - at.cardZ) / 0.02;
  const lateSpeed = (envelopePose(0.98).cardZ - envelopePose(0.96).cardZ) / 0.02;
  expect(earlySpeed).toBeGreaterThan(2);
  expect(lateSpeed).toBeCloseTo(earlySpeed, 5);
  expect(envelopePose(0.6).cameraPullback).toBe(envelopePose(1).cameraPullback);
});
