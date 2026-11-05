import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { createGoldParticles as createSeededGoldParticles } from "./goldParticles";
const createGoldParticles = (camera: THREE.PerspectiveCamera) => createSeededGoldParticles(camera, 47);

it("moves background flakes more slowly than foreground flakes", () => {
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60); camera.position.z = 10.5;
  const particles = createGoldParticles(camera);
  const matrix = new THREE.Matrix4();
  const initial = Array.from({ length: particles.mesh.count }, (_, i) => {
    particles.mesh.getMatrixAt(i, matrix); return { y: matrix.elements[13], z: matrix.elements[14] };
  });
  particles.update(0.1);
  const back: number[] = [], front: number[] = [];
  initial.forEach((point, i) => {
    particles.mesh.getMatrixAt(i, matrix);
    const distance = point.y - matrix.elements[13];
    if (distance <= 0) return; // Ignore the top-of-cycle reset.
    if (point.z < -3) back.push(distance);
    if (point.z > 2) front.push(distance);
  });
  expect(back.length).toBeGreaterThan(40); expect(front.length).toBeGreaterThan(40);
  const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  expect(average(front)).toBeGreaterThan(average(back) * 1.25);
  particles.dispose();
});

it.each([320, 390, 768, 1024, 1440])("falls slowly and stays inside the viewport after repeated cycles at %spx", (width) => {
  const camera = new THREE.PerspectiveCamera(36, width / 900, 0.1, 60);
  camera.position.set(0, 0.25, 10.5);
  camera.lookAt(0, 0.15, 0);
  camera.updateMatrixWorld();
  const particles = createGoldParticles(camera);
  const matrix = new THREE.Matrix4();
  particles.update(60); particles.mesh.getMatrixAt(10, matrix);
  const start = matrix.elements[13];
  particles.update(60.1); particles.mesh.getMatrixAt(10, matrix);
  expect(start - matrix.elements[13]).toBeGreaterThan(0);
  expect(start - matrix.elements[13]).toBeLessThan(0.5);
  for (const seconds of [100, 1000, 10000]) {
    particles.update(seconds);
    for (let i = 0; i < particles.mesh.count; i++) {
      particles.mesh.getMatrixAt(i, matrix);
      const ndc = new THREE.Vector3().setFromMatrixPosition(matrix).project(camera);
      expect(Math.abs(ndc.x)).toBeLessThan(1.2);
      expect(Math.abs(ndc.y)).toBeLessThan(1.2);
    }
  }
  particles.dispose();
});

it("covers the full canvas and reveals individual flakes gradually instead of a single batch", () => {
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60); camera.position.z = 10.5;
  const particles = createGoldParticles(camera);
  const matrix = new THREE.Matrix4();
  const xs: number[] = [], ys: number[] = [];
  for (let i = 0; i < particles.mesh.count; i++) {
    particles.mesh.getMatrixAt(i, matrix);
    const point = new THREE.Vector3().setFromMatrixPosition(matrix).project(camera);
    xs.push(point.x); ys.push(point.y);
  }
  expect(Math.min(...xs)).toBeLessThan(-0.9); expect(Math.max(...xs)).toBeGreaterThan(0.9);
  expect(Math.min(...ys)).toBeLessThan(-0.5); expect(Math.max(...ys)).toBeGreaterThan(0.9);
  const alpha = particles.mesh.geometry.getAttribute("instanceOpacity");
  expect([...alpha.array].every((n) => n === 0)).toBe(true);
  particles.update(0, 2);
  const partial = [...alpha.array];
  expect(partial.some((n) => n === 0)).toBe(true);
  expect(partial.some((n) => n > 0 && n < 1)).toBe(true);
  expect(new Set(partial.map((n) => n.toFixed(3))).size).toBeGreaterThan(30);
  particles.update(0, 5);
  expect([...alpha.array].every((n) => n === 1)).toBe(true);
  expect(particles.mesh.visible).toBe(true);
  particles.dispose();
});

it("fills world depth on both sides of the envelope and stays fixed when the camera retreats", () => {
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.z = 10.5;
  const particles = createGoldParticles(camera);
  const scene = new THREE.Scene(); scene.add(particles.mesh);
  expect(particles.mesh.count).toBeGreaterThanOrEqual(384);
  expect(particles.mesh.parent).toBe(scene);
  expect(particles.mesh.material.depthTest).toBe(true);
  particles.update(0, 3);
  expect(particles.mesh.material.depthWrite).toBe(false);
  const matrix = new THREE.Matrix4();
  const depths: number[] = [];
  for (let i = 0; i < particles.mesh.count; i++) {
    particles.mesh.getMatrixAt(i, matrix); depths.push(matrix.elements[14]);
  }
  expect(depths.filter((z) => z < -0.5).length).toBeGreaterThan(100);
  expect(depths.filter((z) => z > 1.5).length).toBeGreaterThan(60);
  particles.mesh.getMatrixAt(10, matrix);
  const before = matrix.clone();
  camera.position.z = 17;
  camera.updateMatrixWorld();
  particles.update(0); particles.mesh.getMatrixAt(10, matrix);
  expect(matrix.elements).toEqual(before.elements);
  particles.dispose();
});

it("uses reflective gold, changes the glints, and releases GPU resources", () => {
  const particles = createGoldParticles(new THREE.PerspectiveCamera(36, 1, 0.1, 60));
  const material = particles.mesh.material;
  expect(material.metalness).toBeGreaterThan(0.8);
  expect(material.roughness).toBeLessThan(0.3);
  const before = new THREE.Color(), after = new THREE.Color();
  particles.update(0); particles.mesh.getColorAt(0, before);
  particles.update(2); particles.mesh.getColorAt(0, after);
  expect(before.equals(after)).toBe(false);
  const geometryDispose = vi.spyOn(particles.mesh.geometry, "dispose");
  const materialDispose = vi.spyOn(material, "dispose");
  const instanceDispose = vi.spyOn(particles.mesh, "dispose");
  particles.dispose();
  expect(geometryDispose).toHaveBeenCalledOnce();
  expect(materialDispose).toHaveBeenCalledOnce();
  expect(instanceDispose).toHaveBeenCalledOnce();
});

it("edits particle density and size without replacing the simulation or its trajectory", () => {
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 60); camera.position.z = 10.5;
  const particles = createGoldParticles(camera);
  const before = new THREE.Matrix4(), after = new THREE.Matrix4();
  particles.update(10, 10); particles.mesh.getMatrixAt(10, before);
  particles.update(10, 10, { density: 50, particleSize: 2 }); particles.mesh.getMatrixAt(10, after);
  expect(particles.mesh.count).toBe(210);
  expect(new THREE.Vector3().setFromMatrixPosition(after).toArray()).toEqual(new THREE.Vector3().setFromMatrixPosition(before).toArray());
  expect(new THREE.Vector3().setFromMatrixScale(after).x).toBeCloseTo(new THREE.Vector3().setFromMatrixScale(before).x * 2);
  particles.update(10, 10, { density: 0, particleSize: 1 }); expect(particles.mesh.count).toBe(0);
  particles.update(10); expect(particles.mesh.count).toBe(420);
  particles.dispose();
});
