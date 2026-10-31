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

it("joins both flap corners to the pocket rim throughout opening without covering the card exit", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  for (const [name, x, panelZ] of [["foldLeft", -2.25, 0.13], ["foldRight", 2.25, 0.14]] as const) {
    const fold = envelope.getObjectByName(name);
    expect(fold).toBeDefined();
    const bounds = new THREE.Box3().setFromObject(fold!).expandByScalar(1e-6);
    expect(bounds.containsPoint(envelope.localToWorld(new THREE.Vector3(x, 1.4, panelZ)))).toBe(true);
    // The full-width card corridor remains open.
    expect(Math.min(Math.abs(bounds.min.x), Math.abs(bounds.max.x))).toBeGreaterThan(1.725);
    for (let step = 0; step <= 280; step++) {
      applyEnvelopePose(envelope, hinge, frame, card, envelopePose(step / 1000));
      envelope.updateMatrixWorld(true);
      const corner = hinge.localToWorld(new THREE.Vector3(x, 0, 0));
      expect(bounds.containsPoint(corner), `${name} at ${step}`).toBe(true);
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
    expect(ray.intersectObject(envelope, true)[0]?.object.name).toBe("lining");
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
      const bodyCorner = envelope.localToWorld(new THREE.Vector3(x, 1.4, 0.20));
      expect(flapCorner.distanceTo(bodyCorner), `hinge ${x} at ${step}`).toBeLessThan(1e-8);
    }
    for (const name of ["back", "lining", "left", "right", "bottom", "foldLeft", "foldRight"]) {
      const part = envelope.getObjectByName(name)!;
      const expected = envelope.localToWorld(part.position.clone());
      expect(part.getWorldPosition(new THREE.Vector3()).distanceTo(expected)).toBeLessThan(1e-8);
    }
  }
});

it.each([320, 390, 768, 1024, 1440])("keeps the projected flap seam below a quarter pixel throughout opening and settling at %spx", (width) => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  const height = Math.min(700, Math.max(540, width * 0.52));
  const stageWidth = Math.min(1100, width - (width <= 480 ? 32 : 40));
  const camera = new THREE.PerspectiveCamera(36, stageWidth / height, 0.5, 60);
  const restZ = camera.aspect < 0.8 ? 14 : 10.5;
  camera.position.set(0, 0.25, restZ); camera.lookAt(0, 0.15, 0);
  for (let step = 0; step <= 100; step++) {
    const pose = envelopePose(step / 100);
    applyEnvelopePose(envelope, hinge, frame, card, pose);
    camera.position.z = restZ + 6.6 * pose.cardY / 4.45;
    camera.updateMatrixWorld(true); envelope.updateMatrixWorld(true);
    for (const x of [-2.25, 0, 2.25]) {
      const root = hinge.localToWorld(new THREE.Vector3(x, 0, 0)).project(camera);
      const rim = envelope.localToWorld(new THREE.Vector3(x, 1.4, -0.075)).project(camera);
      const distance = Math.hypot((root.x - rim.x) * stageWidth / 2, (root.y - rim.y) * height / 2);
      expect(distance, `gap at ${step}% x=${x}`).toBeLessThan(0.25);
    }
  }
});
