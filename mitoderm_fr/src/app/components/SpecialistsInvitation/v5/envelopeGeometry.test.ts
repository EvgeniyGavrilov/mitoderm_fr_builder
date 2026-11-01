import * as THREE from "three";
import { expect, it } from "vitest";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { applyEnvelopePose, envelopePose } from "./envelopeMotion";

it("keeps closed overlapping panels in one consistent depth order, including the entire upper flap", () => {
  const { envelope } = createEnvelopeGeometry(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  envelope.updateMatrixWorld(true);
  const order = ["flapOutside", "bottom", "right", "left", "lining", "back"];
  const ray = new THREE.Raycaster(); let overlaps = 0;
  for (let y = -1.3; y < 1.4; y += 0.09) for (let x = -2.15; x < 2.2; x += 0.09) {
    ray.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
    const hits = ray.intersectObject(envelope, true);
    if (hits.length < 2) continue;
    overlaps++;
    const indices = hits.map((hit) => order.indexOf(hit.object.name));
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
    for (const hit of hits) {
      const material = (hit.object as THREE.Mesh<THREE.ShapeGeometry, THREE.MeshStandardMaterial>).material;
      expect(material.transparent).toBe(false);
      expect(material.depthTest && material.depthWrite).toBe(true);
    }
  }
  expect(overlaps).toBeGreaterThan(500);
});

it("opens the flap ahead of the body and then above it without cutting through the front panels", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  const flap = envelope.getObjectByName("flapOutside") as THREE.Mesh<THREE.ShapeGeometry>;
  const vertices = flap.geometry.getAttribute("position");
  for (let step = 0; step <= 280; step++) {
    const pose = envelopePose(step / 1000); applyEnvelopePose(envelope, hinge, frame, card, pose);
    envelope.updateMatrixWorld(true);
    for (let i = 0; i < vertices.count; i++) {
      const vertex = envelope.worldToLocal(flap.localToWorld(new THREE.Vector3().fromBufferAttribute(vertices, i)));
      // A triangle is wholly outside the pocket if all its vertices are ahead
      // of the front layer, or all are above the opening.
      if (pose.flap <= Math.PI / 2) expect(vertex.z).toBeGreaterThan(0.17);
      else expect(vertex.y).toBeGreaterThanOrEqual(1.4 - 1e-6);
    }
  }
});
