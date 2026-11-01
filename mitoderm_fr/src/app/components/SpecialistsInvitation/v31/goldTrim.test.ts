import * as THREE from "three";
import { expect, it } from "vitest";
import { createGoldEdgeGeometry, createGoldTrim } from "./goldTrim";
import { createEnvelopeGeometry } from "./envelopeGeometry";
import { applyEnvelopePose, envelopePose } from "./envelopeMotion";

it("keeps gold borders on the existing outline and attaches the triangular border to the rotating flap", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const { flapTrim } = createGoldTrim(envelope, hinge);
  expect(envelope.getObjectByName("bodyGoldTrim")).toBeUndefined();
  expect(flapTrim.parent).toBe(hinge);
  expect(flapTrim.material.color.getHex()).toBe(0xc49b42);
  expect(flapTrim.material.roughness).toBeLessThan(0.2);
  const frame = new THREE.Group(), card = new THREE.Group(); frame.add(card);
  for (const progress of [0, 0.1, 0.28, 0.6, 1]) {
    applyEnvelopePose(envelope, hinge, frame, card, envelopePose(progress));
    envelope.updateMatrixWorld(true);
    expect(flapTrim.localToWorld(new THREE.Vector3(0, -1.73, 0)).distanceTo(hinge.localToWorld(new THREE.Vector3(0, -1.73, 0)))).toBeLessThan(1e-8);
  }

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


it("draws only the two sloped edges on the exterior, leaving the fold and inner face bare", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const { flapTrim } = createGoldTrim(envelope, hinge);
  envelope.updateMatrixWorld(true);
  expect(flapTrim.material.side).toBe(THREE.FrontSide);
  const ray = new THREE.Raycaster();
  for (const x of [-1.122, 1.122]) {
    ray.set(new THREE.Vector3(x, 1.4 - 0.862, 5), new THREE.Vector3(0, 0, -1));
    expect(ray.intersectObject(flapTrim).length).toBeGreaterThan(0);
    ray.set(new THREE.Vector3(x, 1.4 - 0.862, -5), new THREE.Vector3(0, 0, 1));
    expect(ray.intersectObject(flapTrim)).toHaveLength(0);
  }
  ray.set(new THREE.Vector3(0, 1.4 - 0.005, 5), new THREE.Vector3(0, 0, -1));
  expect(ray.intersectObject(flapTrim)).toHaveLength(0);
});

it("adds two exterior sloped strips to each fixed triangle, preserving panel overlap order", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  createGoldTrim(envelope, hinge);
  for (const [name, layer] of [["left", 2], ["right", 3], ["bottom", 4]] as const) {
    const panel = envelope.getObjectByName(name)!;
    const trim = envelope.getObjectByName(`${name}GoldTrim`) as THREE.Mesh<THREE.ShapeGeometry, THREE.MeshPhysicalMaterial>;
    expect(Boolean(trim)).toBe(true);
    expect(trim.parent).toBe(panel);
    expect(trim.renderOrder).toBeGreaterThan(layer);
    expect(trim.renderOrder).toBeLessThan(layer + 1);
    expect(trim.material.polygonOffsetUnits).toBeLessThan(-4 * layer);
    expect(trim.material.polygonOffsetUnits).toBeGreaterThan(-4 * (layer + 1));
    expect(trim.material.side).toBe(THREE.FrontSide);
    expect(trim.material.color.getHex()).toBe(0xc49b42);
  }
});

it("keeps a constant perpendicular foil width and fades the gold at each base", () => {
  const v = (x: number, y: number) => new THREE.Vector2(x, y);
  for (const [a, tip, b] of [
    [v(-2.25,0), v(0,-1.73), v(2.25,0)],
    [v(-2.25,-1.4), v(0.25,-0.35), v(-2.25,1.4)],
    [v(2.25,1.4), v(-0.25,-0.35), v(2.25,-1.4)],
    [v(2.25,-1.28), v(0,0.18), v(-2.25,-1.28)],
  ]) {
    const geometry = createGoldEdgeGeometry(a, tip, b);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()); mesh.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    for (const [start, end] of [[a, tip], [tip, b]]) {
      const delta = end.clone().sub(start), normal = v(-delta.y, delta.x).normalize();
      for (const t of [0.1, 0.5, 0.9]) {
        for (const [distance, hit] of [[0.013, true], [0.015, false]] as const) {
          const point = start.clone().lerp(end, t).addScaledVector(normal, distance);
          ray.set(new THREE.Vector3(point.x, point.y, 1), new THREE.Vector3(0, 0, -1));
          expect(ray.intersectObject(mesh).length > 0, `width at ${t}, ${distance}`).toBe(hit);
        }
      }
    }
    const positions = geometry.getAttribute("position"), colors = geometry.getAttribute("color");
    let base = 1, apex = 0;
    for (let i = 0; i < positions.count; i++) {
      if (Math.hypot(positions.getX(i) - a.x, positions.getY(i) - a.y) < 1e-5) base = colors.getX(i);
      if (Math.hypot(positions.getX(i) - tip.x, positions.getY(i) - tip.y) < 1e-5) apex = colors.getX(i);
    }
    expect(base).toBeLessThan(0.15); expect(apex).toBeGreaterThan(0.9);
    geometry.dispose(); mesh.material.dispose();
  }
});
