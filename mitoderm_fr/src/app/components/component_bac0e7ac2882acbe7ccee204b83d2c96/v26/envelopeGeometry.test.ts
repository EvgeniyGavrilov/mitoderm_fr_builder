import * as THREE from "three";
import { expect, it } from "vitest";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { applyEnvelopePose, envelopePose } from "./envelopeMotion";

// Depth-buffer bias breaks ties for exactly coplanar surfaces on the GPU.
function visibleHits(ray: THREE.Raycaster, object: THREE.Object3D) {
  return ray.intersectObject(object, true).sort((a, b) =>
    Math.abs(a.distance - b.distance) < 1e-7 ? b.object.renderOrder - a.object.renderOrder : a.distance - b.distance);
}


it("keeps closed overlapping panels in one consistent depth order, including the entire upper flap", () => {
  const { envelope } = createEnvelopeGeometry(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  envelope.updateMatrixWorld(true);
  const order = ["flapOutside", "bottom", "right", "left", "lining", "back"];
  const ray = new THREE.Raycaster(); let overlaps = 0;
  for (let y = -1.3; y < 1.4; y += 0.09) for (let x = -2.15; x < 2.2; x += 0.09) {
    ray.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
    const hits = visibleHits(ray, envelope);
    if (hits.length < 2) continue;
    overlaps++;
    const indices = hits.map((hit) => order.indexOf(hit.object.name));
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
    for (const hit of hits) {
      const material = (hit.object as THREE.Mesh<THREE.ShapeGeometry, THREE.MeshStandardMaterial>).material;
      expect(material.transparent).toBe(false);
      expect(material.polygonOffset).toBe(true);
      expect(material.polygonOffsetUnits).toBe(-4 * hit.object.renderOrder);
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
      if (pose.flap <= Math.PI / 2) expect(vertex.z).toBeGreaterThanOrEqual(-1e-6);
      else expect(vertex.y).toBeGreaterThanOrEqual(1.4 - 1e-6);
    }
  }
});

it("uses the same texture coordinates along the flap root and the upper pocket edge", () => {
  const { envelope } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const flap = envelope.getObjectByName("flapOutside") as THREE.Mesh<THREE.ShapeGeometry>;
  const positions = flap.geometry.getAttribute("position"), uv = flap.geometry.getAttribute("uv");
  for (let i = 0; i < positions.count; i++) {
    if (positions.getY(i) !== 0) continue;
    expect(uv.getY(i)).toBeCloseTo(1);
    expect(uv.getX(i)).toBeCloseTo((positions.getX(i) + 2.25) / 4.5);
  }
});

it("shows black lining up to the opening edge instead of an exposed gold back strip", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  applyEnvelopePose(envelope, hinge, frame, card, envelopePose(0.3));
  envelope.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  for (const x of [-1, 0, 1]) for (const y of [1.375, 1.385, 1.395, 1.399]) {
    ray.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
    expect(visibleHits(ray, envelope)[0]?.object.name).toBe("lining");
  }
});

it("keeps both hinge endpoints fixed to the same body coordinates throughout the entire animation", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  // Also exercise a transformed owner: every part must inherit the same root.
  envelope.position.x = 0.7; envelope.rotation.set(-0.1, -0.13, -0.055);
  for (let step = 0; step <= 1000; step++) {
    applyEnvelopePose(envelope, hinge, frame, card, envelopePose(step / 1000));
    envelope.updateMatrixWorld(true);
    for (const x of [-2.25, 2.25]) {
      const flapCorner = hinge.localToWorld(new THREE.Vector3(x, 0, 0));
      const bodyCorner = envelope.localToWorld(new THREE.Vector3(x, 1.4, 0));
      expect(flapCorner.distanceTo(bodyCorner), `hinge ${x} at ${step}`).toBeLessThan(1e-8);
    }
    for (const name of ["back", "lining", "left", "right", "bottom"]) {
      const part = envelope.getObjectByName(name)!;
      const expected = envelope.localToWorld(part.position.clone());
      expect(part.getWorldPosition(new THREE.Vector3()).distanceTo(expected)).toBeLessThan(1e-8);
    }
  }
});

it("fills the visible opening up to the flap root with the rear lining throughout the animation", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  for (const width of [320, 768, 1440]) {
    const height = Math.min(700, Math.max(540, width * 0.52));
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    const restZ = camera.aspect < 0.8 ? 14 : 10.5;
    camera.position.set(0, 0.25, restZ); camera.lookAt(0, 0.15, 0);
    for (const progress of [0.28, 0.45, 0.6, 0.76, 0.9, 1]) {
      const pose = envelopePose(progress); applyEnvelopePose(envelope, hinge, frame, card, pose);
      camera.position.z = restZ + 6.6 * pose.cameraPullback;
      envelope.updateMatrixWorld(true); camera.updateMatrixWorld(true);
      const root = hinge.localToWorld(new THREE.Vector3(0, 0, 0)).project(camera);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(root.x, root.y - 0.2 / height), camera);
      expect(visibleHits(ray, envelope)[0]?.object.name, `opening at ${progress} width ${width}`).toBe("lining");
    }
  }
});

it("has a flat shared outline with no raised back or depth offsets between paper panels", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  envelope.updateMatrixWorld(true);
  for (const name of ["back", "lining", "left", "right", "bottom", "flapOutside", "flapInside"]) {
    const part = envelope.getObjectByName(name) as THREE.Mesh;
    const bounds = new THREE.Box3().setFromObject(part);
    expect(bounds.min.z, name).toBeCloseTo(0, 7);
    expect(bounds.max.z, name).toBeCloseTo(0, 7);
    expect(bounds.min.x, name).toBeGreaterThanOrEqual(-2.25 - 1e-6);
    expect(bounds.max.x, name).toBeLessThanOrEqual(2.25 + 1e-6);
    if (name !== "left" && name !== "right") {
      expect(bounds.min.x, name).toBeCloseTo(-2.25);
      expect(bounds.max.x, name).toBeCloseTo(2.25);
    }
    if (name !== "bottom") expect(bounds.max.y, name).toBeCloseTo(1.4);
    expect(bounds.max.y, name).toBeLessThanOrEqual(1.4 + 1e-6);
  }
  expect(hinge.position.toArray()).toEqual([0, 1.4, 0]);
});
