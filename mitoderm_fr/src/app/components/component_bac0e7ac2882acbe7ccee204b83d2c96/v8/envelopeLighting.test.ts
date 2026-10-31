import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { createStageLighting } from "./envelopeLighting";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { envelopePose } from "./envelopeMotion";

it("projects the envelope shadow onto a lit floor below the complete animation", () => {
  const scene = new THREE.Scene();
  const { envelope } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()); scene.add(envelope);
  const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, 0.025), new THREE.MeshStandardMaterial()); scene.add(card);
  const { key, floor } = createStageLighting(scene, envelope, card);
  expect(key.castShadow && floor.receiveShadow && card.castShadow).toBe(true);
  envelope.traverse((object) => { if (object instanceof THREE.Mesh) expect(object.castShadow).toBe(true); });
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(key.position, new THREE.Vector3().subVectors(new THREE.Vector3(), key.position).normalize());
  const hit = ray.intersectObject(floor)[0];
  expect(hit).toBeDefined();
  expect(hit.point.y).toBeCloseTo(floor.position.y);
  expect(hit.point.z).toBeLessThan(0); // cast behind and below the envelope
  for (let step = 0; step <= 100; step++) {
    expect(floor.position.y).toBeLessThan(envelopePose(step / 100).envelopeY - 1.4);
  }
  expect(key.intensity).toBeGreaterThan(50);
  expect(key.shadow.camera.near).toBeLessThan(key.position.length());
  expect(key.shadow.camera.far).toBeGreaterThan(key.position.distanceTo(hit.point));
});

it("releases the shadow render targets on disposal", () => {
  const { dispose, key } = createStageLighting(new THREE.Scene(), new THREE.Group(), new THREE.Mesh());
  const release = vi.spyOn(key.shadow, "dispose");
  dispose();
  expect(release).toHaveBeenCalledOnce();
});

it("brightens the spotlight slightly and reduces shadow density without making the floor transparent", () => {
  const { key, floor } = createStageLighting(new THREE.Scene(), new THREE.Group(), new THREE.Mesh());
  expect(key.intensity).toBeGreaterThan(100);
  expect(key.intensity).toBeLessThanOrEqual(125);
  expect(key.shadow.intensity).toBeGreaterThan(0.5);
  expect(key.shadow.intensity).toBeLessThan(1);
  expect(floor.material.transparent).toBe(false);
});
