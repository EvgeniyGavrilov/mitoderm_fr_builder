import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { createFilamentLighting } from "./filamentLighting";
it("adds finite line emission to physical materials without creating lights and restores hooks", () => {
  const scene = new THREE.Scene();
  const material = new THREE.MeshStandardMaterial();
  const hook = material.onBeforeCompile;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(), material));
  const illumination = createFilamentLighting(scene);
  const camera = new THREE.PerspectiveCamera(); camera.updateMatrixWorld();
  illumination.update({ segments: [{ a: new THREE.Vector3(-1, 1, 0), b: new THREE.Vector3(1, 1, 0) }], intensity: 1, color: "#ffbf70", diffusion: .04, enabled: true }, camera);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  expect(shader.uniforms.uFilamentCount.value).toBe(1);
  expect(shader.uniforms.uFilamentPower.value).toBeGreaterThan(0);
  expect(shader.fragmentShader).toContain("atan(");
  expect(shader.fragmentShader).toContain("RE_Direct( filamentIncident");
  expect(scene.children.some(object => object instanceof THREE.Light)).toBe(false);
  illumination.update({ segments: [], intensity: 0, color: "#ffbf70", diffusion: .04, enabled: false }, camera);
  expect(shader.uniforms.uFilamentPower.value).toBe(0);
  const release = vi.spyOn(shader.uniforms.uFilamentSegments.value, "dispose");
  illumination.dispose(); expect(release).toHaveBeenCalled();
  expect(material.onBeforeCompile).toBe(hook);
});

it("illuminates all seven envelope panels but leaves every card face unchanged", async () => {
  const { createEnvelopeGeometry } = await import("./envelopeGeometry");
  const { createCardPaperMaterial } = await import("./cardLighting");
  const scene = new THREE.Scene();
  const outside = new THREE.MeshStandardMaterial({ metalness: .68, roughness: .43 });
  const inside = new THREE.MeshStandardMaterial({ roughness: .88 });
  const { envelope } = createEnvelopeGeometry(outside, inside);
  const paper = createCardPaperMaterial();
  const face = new THREE.MeshBasicMaterial();
  const card = new THREE.Mesh(new THREE.BoxGeometry(), [paper, paper, paper, paper, face, paper]);
  scene.add(envelope, card);
  const paperHook = paper.onBeforeCompile, faceHook = face.onBeforeCompile;
  const illumination = createFilamentLighting(scene, card.material);
  const camera = new THREE.PerspectiveCamera();
  const segments = [{ a: new THREE.Vector3(-1, -2, .35), b: new THREE.Vector3(1, -2, .35) }];
  illumination.update({ segments, intensity: 1, color: "#d8bd7e", diffusion: .037, enabled: true }, camera);
  const shaders: { uniforms: Record<string, { value: unknown }> }[] = [];
  envelope.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
    object.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.fragmentShader).toContain("RE_Direct( filamentIncident");
    expect(shader.uniforms.uFilamentPower.value).toBeGreaterThan(0);
    expect(shader.uniforms.uFilamentColor.value.getHexString()).toBe("d8bd7e");
    shaders.push(shader);
  });
  expect(shaders).toHaveLength(7);
  expect(paper.onBeforeCompile).toBe(paperHook);
  expect(face.onBeforeCompile).toBe(faceHook);
  illumination.update({ segments, intensity: 0, color: "#ffbf70", diffusion: .037, enabled: true }, camera);
  shaders.forEach(shader => expect(shader.uniforms.uFilamentPower.value).toBe(0));
  illumination.dispose();
  envelope.traverse(object => {
    if (object instanceof THREE.Mesh) { object.geometry.dispose(); object.material.dispose(); }
  });
  card.geometry.dispose(); paper.dispose(); face.dispose(); outside.dispose(); inside.dispose();
});
