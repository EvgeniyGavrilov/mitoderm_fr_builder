import * as THREE from "three";
import { expect, it } from "vitest";
import { createGoldTrim } from "./goldTrim";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { applyEnvelopePose, envelopePose } from "./envelopeMotion";

it("keeps gold borders on the existing outline and attaches the triangular border to the rotating flap", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const { bodyTrim, flapTrim } = createGoldTrim(envelope, hinge);
  expect(bodyTrim.parent).toBe(envelope); expect(flapTrim.parent).toBe(hinge);
  expect(bodyTrim.material.color.getHex()).toBe(0xc49b42);
  expect(flapTrim.material.roughness).toBeLessThan(0.2);
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  for (const progress of [0, 0.1, 0.28, 0.6, 1]) {
    applyEnvelopePose(envelope, hinge, frame, card, envelopePose(progress));
    envelope.updateMatrixWorld(true);
    expect(flapTrim.localToWorld(new THREE.Vector3(0, -1.73, 0)).distanceTo(hinge.localToWorld(new THREE.Vector3(0, -1.73, 0)))).toBeLessThan(1e-8);
  }
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1));
  expect(ray.intersectObject(bodyTrim)).toHaveLength(0); // border, not a gold panel
});

it("sweeps the highlight only while the flap is opening and turns it off for reduced motion's final pose", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const { update, glint } = createGoldTrim(envelope, hinge);
  update(0); expect(glint.intensity).toBe(0);
  update(0.07); const start = glint.position.x; expect(glint.intensity).toBeGreaterThan(0);
  update(0.21); expect(glint.position.x).toBeGreaterThan(start);
  update(0.28); expect(glint.intensity).toBe(0);
  update(1); expect(glint.intensity).toBe(0);
});
