import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { createGoldParticles } from "./goldParticles";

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

it("starts empty and gradually emits flakes from the top before filling the volume", () => {
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.z = 10.5;
  const particles = createGoldParticles(camera);
  const matrix = new THREE.Matrix4();
  function visibleFlakes(seconds: number) {
    particles.update(seconds);
    const positions: THREE.Vector3[] = [];
    for (let i = 0; i < particles.mesh.count; i++) {
      particles.mesh.getMatrixAt(i, matrix);
      if (new THREE.Vector3().setFromMatrixScale(matrix).length() > 0) {
        positions.push(new THREE.Vector3().setFromMatrixPosition(matrix).project(camera));
      }
    }
    return positions;
  }
  expect(visibleFlakes(0)).toHaveLength(0);
  const early = visibleFlakes(2);
  expect(early.length).toBeGreaterThan(0);
  expect(early.length).toBeLessThan(particles.mesh.count / 4);
  expect(early.every((point) => point.y > 0.85)).toBe(true);
  expect(visibleFlakes(60).length).toBeGreaterThan(particles.mesh.count * 0.9);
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
  expect(particles.mesh.material.depthWrite).toBe(true);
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
