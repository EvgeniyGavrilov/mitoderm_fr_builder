import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { createGoldParticles } from "./goldParticles";

it.each([320, 390, 768, 1024, 1440])("falls slowly and stays inside the viewport after repeated cycles at %spx", (width) => {
  const camera = new THREE.PerspectiveCamera(36, width / 900, 0.1, 60);
  const particles = createGoldParticles(camera);
  const matrix = new THREE.Matrix4();
  particles.update(0); particles.mesh.getMatrixAt(10, matrix);
  const start = matrix.elements[13];
  particles.update(1); particles.mesh.getMatrixAt(10, matrix);
  expect(start - matrix.elements[13]).toBeGreaterThan(0);
  expect(start - matrix.elements[13]).toBeLessThan(0.2);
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
