import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import rubik from "./assets/welcome-rubik.json";
import { createWelcomeGlass } from "./welcomeGlass";

it("uses actual Rubik outlines with a common cap height, baseline and shallow depth", () => {
  const artwork = createWelcomeGlass();
  const font = new FontLoader().parse(rubik);
  expect(artwork.group.children.map(child => child.name).join("")).toBe("WELCOME");
  for (const letter of artwork.group.children as THREE.Mesh<THREE.ExtrudeGeometry>[]) {
    expect(letter.geometry).toBeInstanceOf(THREE.ExtrudeGeometry);
    letter.geometry.computeBoundingBox();
    const box = letter.geometry.boundingBox!;
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(box.max.y).toBeCloseTo(1.75, 5);
    expect(box.max.z - box.min.z).toBeLessThan(.15);
    const original = new THREE.ShapeGeometry(font.generateShapes(letter.name, 1));
    original.computeBoundingBox();
    const originalSize = original.boundingBox!.getSize(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // The shallow bevel slightly expands the font silhouette.
    expect(Math.abs(size.x / size.y - originalSize.x / originalSize.y)).toBeLessThan(.015);
    original.dispose();
  }
  expect((artwork.group.children[4] as THREE.Mesh<THREE.ExtrudeGeometry>).geometry.parameters.shapes[0].holes).toHaveLength(1);
  artwork.dispose();
});

it("uses cube refraction from the reference while retaining light and shadow response", () => {
  const artwork = createWelcomeGlass();
  artwork.group.traverse(object => {
    expect(object instanceof THREE.Light).toBe(false);
    if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshPhongMaterial)) return;
    const material = object.material as THREE.MeshPhongMaterial;
    expect(material).toBeInstanceOf(THREE.MeshPhongMaterial);
    expect(material.envMap!.mapping).toBe(THREE.CubeRefractionMapping);
    expect(material.refractionRatio).toBe(.95);
    expect(material.transparent).toBe(true);
    expect(material.emissive.getHex()).toBe(0xd8bd7e);
    expect(material.emissiveIntensity).toBeLessThan(.5);
    expect(material.emissiveMap).toBeTruthy();
    expect(object.receiveShadow).toBe(true);
  });
  artwork.dispose();
});

it("fits the complete word behind the envelope at five screen widths", () => {
  const artwork = createWelcomeGlass();
  for (const width of [320, 390, 768, 1024, 1440]) {
    const camera = new THREE.PerspectiveCamera(36, width / 600, .1, 60);
    camera.position.z = width < 480 ? 14 : 10.5;
    artwork.resize(camera);
    const bounds = new THREE.Box3().setFromObject(artwork.group);
    const available = 2 * (camera.position.z - artwork.group.position.z) * Math.tan(THREE.MathUtils.degToRad(18)) * camera.aspect;
    expect(bounds.getSize(new THREE.Vector3()).x).toBeLessThan(available * .94);
    expect(bounds.max.z).toBeLessThan(-.5);
  }
  artwork.dispose();
});

it("hides the lettering during cube capture and restores visibility even on capture failure", () => {
  const artwork = createWelcomeGlass();
  const capture = vi.spyOn(THREE.CubeCamera.prototype, "update").mockImplementation(() => {
    expect(artwork.group.visible).toBe(false);
    throw new Error("capture failed");
  });
  expect(() => artwork.capture({} as THREE.WebGLRenderer, new THREE.Scene())).toThrow("capture failed");
  expect(artwork.group.visible).toBe(true);
  capture.mockRestore();
  artwork.dispose();
});

it("keeps font faces in the geometric shadow of the envelope", async () => {
  const { createStageLighting } = await import("./envelopeLighting");
  const { createEnvelopeGeometry } = await import("./envelopeGeometry");
  const { applyLightSettings, DEFAULT_LIGHT_SETTINGS } = await import("./lightSettings");
  const { envelope } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  const scene = new THREE.Scene(); scene.add(envelope);
  const lighting = createStageLighting(scene, envelope, new THREE.Mesh());
  applyLightSettings(lighting.key, DEFAULT_LIGHT_SETTINGS);
  const artwork = createWelcomeGlass(); scene.add(artwork.group); scene.updateMatrixWorld(true);
  let shadowed = 0;
  for (const letter of artwork.group.children as THREE.Mesh[]) {
    const positions = letter.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i += 32) {
      const vertex = letter.localToWorld(new THREE.Vector3().fromBufferAttribute(positions, i));
      const ray = new THREE.Raycaster(lighting.key.position, vertex.clone().sub(lighting.key.position).normalize(), 0, lighting.key.position.distanceTo(vertex) - .01);
      if (ray.intersectObject(envelope, true).length) shadowed++;
    }
  }
  expect(shadowed).toBeGreaterThan(0);
  artwork.dispose(); lighting.dispose();
});

it("adjusts only internal text light, supports complete darkness and preserves glass refraction", () => {
  const artwork = createWelcomeGlass();
  artwork.setTextLight({ intensity: 1.5, glow: .8, diffusion: .08, color: "#ffbf70" });
  for (const letter of artwork.group.children as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshPhongMaterial>[]) {
    expect(letter.material.emissive.getHexString()).toBe("ffbf70");
    expect(letter.material.emissiveIntensity).toBeCloseTo(1.2);
    expect(letter.material.refractionRatio).toBe(.95);
  }
  artwork.setTextLight({ intensity: 0, glow: 2, diffusion: .01, color: "#ffbf70" });
  for (const letter of artwork.group.children as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshPhongMaterial>[]) {
    expect(letter.material.emissiveIntensity).toBe(0);
    expect(letter.getObjectByName("incandescent-filament")!.visible).toBe(false);
  }
  artwork.dispose();
});
