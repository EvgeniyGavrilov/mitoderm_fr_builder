import * as THREE from "three";
import { expect, it } from "vitest";
import { createInteriorGridTexture } from "./interiorPattern";
import { createEnvelopeGeometry } from "./envelopeGeometry";

it("creates an opaque repeating pattern with mipmaps for the dark interior", () => {
  const texture = createInteriorGridTexture();
  expect(texture.wrapS).toBe(THREE.RepeatWrapping); expect(texture.wrapT).toBe(THREE.RepeatWrapping);
  expect(texture.generateMipmaps).toBe(true);
  const pixels = texture.image.data;
  const brightness = [];
  for (let i = 0; i < pixels.length; i += 4) {
    expect(pixels[i + 3]).toBe(255); brightness.push(pixels[i]);
  }
  expect(Math.max(...brightness)).toBeGreaterThan(Math.min(...brightness));
  texture.dispose();
});

it("maps the interior as one continuous surface across the fully opened fold with equal grid spacing", () => {
  const { envelope, hinge } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  hinge.rotation.x = -Math.PI; envelope.updateMatrixWorld(true);
  for (const name of ["lining", "flapInside"]) {
    const mesh = envelope.getObjectByName(name) as THREE.Mesh<THREE.ShapeGeometry>;
    const positions = mesh.geometry.getAttribute("position"), uv = mesh.geometry.getAttribute("uv");
    for (let i = 0; i < positions.count; i++) {
      const point = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(positions, i));
      expect(uv.getX(i)).toBeCloseTo(point.x / 0.28, 5);
      expect(uv.getY(i)).toBeCloseTo((point.y - 1.4) / 0.28, 5);
    }
  }
});
