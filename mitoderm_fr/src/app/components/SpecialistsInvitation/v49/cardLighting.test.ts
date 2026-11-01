import * as THREE from "three";
import { expect, it } from "vitest";
import { createCardPaperMaterial } from "./cardLighting";
import { createFilamentLighting } from "./filamentLighting";
it("keeps scene spotlight shading on paper but excludes both text light strategies", () => {
  const material = createCardPaperMaterial();
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.BoxGeometry(), material));
  const illumination = createFilamentLighting(scene, [material]);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  expect(shader.fragmentShader).not.toContain("getPointLightInfo(");
  expect(shader.fragmentShader).toContain("getSpotLightInfo(");
  expect(shader.fragmentShader).not.toContain("uFilamentPower");
  expect(material.depthWrite).toBe(true);
  illumination.dispose(); material.dispose();
});
