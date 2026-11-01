import * as THREE from "three";
import { expect, it } from "vitest";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import rubik from "./assets/welcome-rubik.json";
import { createFilament, insideGlyph } from "./filament";

it("keeps every filament inside the real glyph and between its glass faces", () => {
  const font = new FontLoader().parse(rubik);
  for (const character of "WELCOME") {
    const shapes = font.generateShapes(character, 1);
    const filament = createFilament(shapes);
    expect(filament.group.children.length).toBeGreaterThan(0);
    for (const mesh of filament.group.children as THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>[]) {
      const path = mesh.geometry.parameters.path;
      for (let i = 0; i < 300; i++) {
        const point = path.getPointAt(i / 300);
        expect(insideGlyph(new THREE.Vector2(point.x, point.y), shapes), character).toBe(true);
        expect(point.z).toBeGreaterThan(0);
        expect(point.z).toBeLessThan(.045);
      }
      expect(mesh.material.color.r).toBeGreaterThan(mesh.material.color.b);
      expect(mesh.material.toneMapped).toBe(true);
    }
    expect(filament.glow.image.data.some((value, index) => index % 4 !== 3 && value > 0)).toBe(true);
    filament.dispose();
  }
});

it("changes glow spread in place without rebuilding the wire geometry", () => {
  const shapes = new FontLoader().parse(rubik).generateShapes("E", 1);
  const filament = createFilament(shapes);
  const mesh = filament.group.children[0] as THREE.Mesh;
  const geometry = mesh.geometry;
  const texture = filament.glow;
  filament.setLight({ intensity: 1, glow: .45, diffusion: .01, color: "#ffbf70" });
  const narrow = texture.image.data.reduce((sum, value, index) => sum + (index % 4 === 3 ? 0 : value), 0);
  filament.setLight({ intensity: 1, glow: .45, diffusion: .1, color: "#ffbf70" });
  const broad = texture.image.data.reduce((sum, value, index) => sum + (index % 4 === 3 ? 0 : value), 0);
  expect(broad).toBeGreaterThan(narrow);
  expect(mesh.geometry).toBe(geometry);
  expect(filament.glow).toBe(texture);
  filament.dispose();
});

it("adds a separate illuminated inner ring to O without crossing its hole", () => {
  const font = new FontLoader().parse(rubik);
  const shapes = font.generateShapes("O", 1);
  const filament = createFilament(shapes);
  const inner = filament.group.children.filter(mesh => mesh.userData.contour === "inner");
  expect(inner.length).toBeGreaterThan(0);
  for (const mesh of inner as THREE.Mesh<THREE.TubeGeometry>[]) for (let i = 0; i < 100; i++) {
    const point = mesh.geometry.parameters.path.getPointAt(i / 100);
    expect(insideGlyph(new THREE.Vector2(point.x, point.y), shapes)).toBe(true);
  }
  filament.dispose();
});

it("samples illumination on the actual inset wires, including the inner ring", () => {
  const shapes = new FontLoader().parse(rubik).generateShapes("o", 1);
  const filament = createFilament(shapes);
  expect(filament.lightSamples).toHaveLength(8);
  for (const point of filament.lightSamples) {
    expect(insideGlyph(new THREE.Vector2(point.x, point.y), shapes)).toBe(true);
    expect(point.z).toBeCloseTo(.0225);
  }
  const innerMeshes = filament.group.children.filter(child => child.userData.contour === "inner") as THREE.Mesh<THREE.TubeGeometry>[];
  expect(filament.lightSamples.some(point => innerMeshes.some(mesh => Array.from({ length: 1000 }, (_, i) => mesh.geometry.parameters.path.getPointAt(i / 1000)).some(onWire => onWire.distanceTo(point) < .005)))).toBe(true);
  filament.dispose();
});
