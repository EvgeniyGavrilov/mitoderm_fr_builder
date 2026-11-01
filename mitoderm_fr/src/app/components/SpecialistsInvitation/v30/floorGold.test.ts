import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { createFloorGold } from "./floorGold";

it("covers the entire floor evenly with randomly offset, flat, translucent gold flakes", () => {
  const floor = new THREE.Object3D(); floor.position.set(0, -2.65, -2); floor.rotation.x = -Math.PI / 2;
  let seed = 47;
  const random = () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
  const gold = createFloorGold(floor, random);
  expect(gold.mesh.count).toBe(11520);
  expect(gold.mesh.parent).toBe(floor);
  expect(gold.mesh.material.transparent).toBe(true);
  expect(gold.mesh.material.opacity).toBeGreaterThan(0);
  expect(gold.mesh.material.opacity).toBeLessThan(1);
  expect(gold.mesh.material.metalness).toBeGreaterThan(0.8);
  expect(gold.mesh.receiveShadow).toBe(true);
  floor.updateMatrixWorld(true);
  const cells = new Set<string>(), scales = new Set<string>(), angles = new Set<string>();
  for (let i = 0; i < gold.mesh.count; i++) {
    const matrix = new THREE.Matrix4(); gold.mesh.getMatrixAt(i, matrix);
    const position = new THREE.Vector3().setFromMatrixPosition(matrix);
    expect(Math.abs(position.x)).toBeLessThan(14);
    expect(Math.abs(position.y)).toBeLessThan(26);
    const world = position.clone().applyMatrix4(floor.matrixWorld);
    expect(world.y).toBeCloseTo(-2.647, 5);
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(matrix).transformDirection(floor.matrixWorld);
    expect(normal.y).toBeCloseTo(1);
    cells.add(`${Math.floor((position.x + 14) / 28 * 80)},${Math.floor((position.y + 26) / 52 * 144)}`);
    scales.add(matrix.elements[0].toFixed(4)); angles.add(matrix.elements[1].toFixed(4));
  }
  expect(cells.size).toBe(gold.mesh.count);
  expect(scales.size).toBeGreaterThan(100);
  expect(angles.size).toBeGreaterThan(100);
  const geometry = vi.spyOn(gold.mesh.geometry, "dispose"), material = vi.spyOn(gold.mesh.material, "dispose"), instances = vi.spyOn(gold.mesh, "dispose");
  gold.dispose();
  expect(gold.mesh.parent).toBeNull();
  expect(geometry).toHaveBeenCalledOnce(); expect(material).toHaveBeenCalledOnce(); expect(instances).toHaveBeenCalledOnce();
});

it("shimmers selectively under the spotlight without moving the floor particles", () => {
  const floor = new THREE.Object3D(); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.65;
  let seed = 47;
  const random = () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
  const gold = createFloorGold(floor, random);
  const light = new THREE.SpotLight(0xffffff, 1000, 100, Math.PI / 3, 0.5);
  light.position.set(0, 15, 0); light.target.position.set(0, -2.65, 0);
  const matrices = gold.mesh.instanceMatrix.array.slice();
  gold.update(0, light);
  const before = gold.mesh.instanceColor!.array.slice();
  gold.update(2, light);
  const after = gold.mesh.instanceColor!.array;
  let changed = 0, unchanged = 0;
  for (let i = 0; i < gold.mesh.count; i++) {
    if (Math.abs(before[i * 3] - after[i * 3]) > 0.0001) changed++; else unchanged++;
  }
  expect(changed).toBeGreaterThan(100); expect(unchanged).toBeGreaterThan(100);
  expect(gold.mesh.instanceMatrix.array).toEqual(matrices);
  light.target.position.set(0, 30, 0);
  gold.update(0, light); const dark = gold.mesh.instanceColor!.array.slice();
  gold.update(2, light);
  expect(gold.mesh.instanceColor!.array).toEqual(dark);
  expect(gold.mesh.material.emissiveIntensity).toBe(0);
  gold.dispose();
});
