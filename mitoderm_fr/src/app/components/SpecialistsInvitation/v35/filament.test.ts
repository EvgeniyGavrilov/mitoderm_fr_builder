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
