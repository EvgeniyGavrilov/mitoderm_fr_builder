import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { createStageLighting } from "./envelopeLighting";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { applyEnvelopePose, envelopePose } from "./envelopeMotion";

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

it("receives the moving flap shadow on the envelope body without treating the logo as a shadow receiver", () => {
  const scene = new THREE.Scene();
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  scene.add(envelope);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ transparent: true })); logo.name = "logo"; envelope.add(logo);
  const { key } = createStageLighting(scene, envelope, new THREE.Mesh());
  for (const name of ["back", "lining", "left", "right", "bottom"]) {
    expect(envelope.getObjectByName(name) as THREE.Mesh).toHaveProperty("receiveShadow", true);
  }
  expect(logo.receiveShadow || logo.castShadow).toBe(false);
  const flap = envelope.getObjectByName("flapOutside") as THREE.Mesh;
  expect(flap.castShadow).toBe(true);
  // During opening, the key light's rays meet the flap before the front pocket.
  for (const progress of [0.08, 0.10, 0.12]) {
    hinge.rotation.x = -envelopePose(progress).flap;
    scene.updateMatrixWorld(true);
    const onFlap = flap.localToWorld(new THREE.Vector3(0, -1.1, 0));
    const ray = new THREE.Raycaster(key.position, onFlap.clone().sub(key.position).normalize());
    const hits = ray.intersectObject(envelope, true);
    const flapHit = hits.find((hit) => hit.object.name.startsWith("flap"));
    const bodyHit = hits.find((hit) => ["left", "right", "bottom"].includes(hit.object.name));
    expect(flapHit).toBeDefined(); expect(bodyHit).toBeDefined();
    expect(flapHit!.distance).toBeLessThan(bodyHit!.distance);
  }
});

it("lets both faces of the upper flap receive shadows from the extracted card", () => {
  const scene = new THREE.Scene();
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()); scene.add(envelope);
  const frame = new THREE.Group(); scene.add(frame);
  const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, 0.025), new THREE.MeshStandardMaterial()); frame.add(card);
  const { key } = createStageLighting(scene, envelope, card);
  for (const name of ["flapOutside", "flapInside"]) {
    expect(envelope.getObjectByName(name) as THREE.Mesh).toHaveProperty("receiveShadow", true);
  }
  applyEnvelopePose(envelope, hinge, frame, card, envelopePose(0.74));
  scene.updateMatrixWorld(true);
  const onCard = card.localToWorld(new THREE.Vector3(0, -2, 0.0125));
  const ray = new THREE.Raycaster(key.position, onCard.clone().sub(key.position).normalize());
  const cardHit = ray.intersectObject(card)[0];
  const flapHit = ray.intersectObject(hinge, true)[0];
  expect(cardHit).toBeDefined(); expect(flapHit).toBeDefined();
  expect(cardHit.distance).toBeLessThan(flapHit.distance);
});
