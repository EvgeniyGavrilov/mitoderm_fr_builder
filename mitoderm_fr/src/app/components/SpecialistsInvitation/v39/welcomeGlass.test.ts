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
  artwork.group.updateMatrixWorld(true);
  const o = artwork.group.children[4] as THREE.Mesh;
  const center = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  const throughHole = new THREE.Raycaster(new THREE.Vector3(center.x, center.y, 10), new THREE.Vector3(0, 0, -1));
  expect(throughHole.intersectObject(o, false)).toHaveLength(0);
  artwork.dispose();
});

it("uses cube refraction from the reference while retaining light and shadow response", () => {
  const artwork = createWelcomeGlass();
  artwork.group.traverse(object => {
    expect(object instanceof THREE.Light).toBe(false);
    if (!(object instanceof THREE.Mesh) || object.parent !== artwork.group) return;
    const material = object.material as THREE.MeshBasicMaterial;
    expect(material).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(material.envMap!.mapping).toBe(THREE.CubeRefractionMapping);
    expect(material.refractionRatio).toBe(.985);
    expect(material.transparent).toBe(false);
    expect(material.opacity).toBe(1);
    expect(material.combine).toBe(THREE.MultiplyOperation);
    expect(material.userData.textColor.value.getHex()).toBe(0xd8bd7e);
    expect(material.userData.textGlow.value).toBeLessThan(.5);
    const shader = { ...THREE.ShaderLib.basic, uniforms: {} };
    material.onBeforeCompile(shader, {});
    expect(shader.uniforms.uTextMap.value.isDataTexture).toBe(true);
    expect(object.receiveShadow).toBe(true);
  });
  artwork.dispose();
});

it("fits the complete word in front of the envelope at five screen widths", () => {
  const artwork = createWelcomeGlass();
  for (const width of [320, 390, 768, 1024, 1440]) {
    const camera = new THREE.PerspectiveCamera(36, width / 600, .1, 60);
    camera.position.z = width < 480 ? 14 : 10.5;
    artwork.resize(camera);
    const bounds = new THREE.Box3().setFromObject(artwork.group);
    const available = 2 * (camera.position.z - artwork.group.position.z) * Math.tan(THREE.MathUtils.degToRad(18)) * camera.aspect;
    expect(bounds.getSize(new THREE.Vector3()).x).toBeLessThan(available * .94);
    expect(bounds.min.z).toBeGreaterThan(.1);
  }
  artwork.dispose();
});

it("uses the six Park3Med faces from the reference and releases the environment texture", () => {
  const load = vi.spyOn(THREE.CubeTextureLoader.prototype, "load");
  const artwork = createWelcomeGlass();
  const material = (artwork.group.children[0] as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>).material;
  expect(load.mock.calls[0][0].map(url => url.split("/").pop())).toEqual(["px.jpg", "nx.jpg", "py.jpg", "ny.jpg", "pz.jpg", "nz.jpg"]);
  load.mockRestore();
  const release = vi.spyOn(material.envMap!, "dispose");
  artwork.dispose();
  expect(release).toHaveBeenCalled();
});

it("places glass faces closer to the camera than the envelope where their projections overlap", async () => {
  const { createEnvelopeGeometry } = await import("./envelopeGeometry");
  const { envelope } = createEnvelopeGeometry(new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial());
  envelope.updateMatrixWorld(true);
  const artwork = createWelcomeGlass(); artwork.group.updateMatrixWorld(true);
  const camera = new THREE.Vector3(0, .25, 10.5);
  let overlapping = 0;
  for (const letter of artwork.group.children as THREE.Mesh[]) {
    const positions = letter.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i += 32) {
      const vertex = letter.localToWorld(new THREE.Vector3().fromBufferAttribute(positions, i));
      const ray = new THREE.Raycaster(camera, vertex.clone().sub(camera).normalize());
      const hit = ray.intersectObject(envelope, true)[0];
      if (hit) {
        expect(camera.distanceTo(vertex)).toBeLessThan(hit.distance);
        overlapping++;
      }
    }
  }
  expect(overlapping).toBeGreaterThan(0);
  artwork.dispose();
});

it("adjusts only internal text light, supports complete darkness and preserves glass refraction", () => {
  const artwork = createWelcomeGlass();
  artwork.update(2);
  artwork.setTextLight({ intensity: 1.5, glow: .8, diffusion: .08, color: "#ffbf70" });
  for (const letter of artwork.group.children as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>[]) {
    expect(letter.material.userData.textColor.value.getHexString()).toBe("ffbf70");
    expect(letter.material.userData.textGlow.value).toBeCloseTo(1.2);
    expect(letter.material.refractionRatio).toBe(.985);
  }
  artwork.setTextLight({ intensity: 0, glow: 2, diffusion: .01, color: "#ffbf70" });
  for (const letter of artwork.group.children as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>[]) {
    expect(letter.material.userData.textGlow.value).toBe(0);
    expect(letter.getObjectByName("incandescent-filament")!.visible).toBe(false);
  }
  artwork.dispose();
});

it("keeps the large lettering standing on the actual floor after resize", () => {
  const artwork = createWelcomeGlass();
  const camera = new THREE.PerspectiveCamera(36, 1800 / 900, .1, 60);
  camera.position.z = 10.5;
  artwork.resize(camera);
  const size = new THREE.Box3().setFromObject(artwork.group).getSize(new THREE.Vector3());
  expect(size.x / 4.5).toBeCloseTo(1.08, 3);
  expect(size.y).toBeGreaterThan(.5);
  expect(artwork.group.position.y).toBe(-2.65);
  artwork.dispose();
});

it("keeps all seven letter bases on the scene floor at every viewport width", async () => {
  const { createStageLighting } = await import("./envelopeLighting");
  const lighting = createStageLighting(new THREE.Scene(), new THREE.Group(), new THREE.Mesh());
  const artwork = createWelcomeGlass();
  for (const width of [320, 390, 768, 1024, 1440]) {
    const camera = new THREE.PerspectiveCamera(36, width / 800, .1, 60);
    camera.position.z = width < 480 ? 14 : 10.5;
    artwork.resize(camera);
    artwork.group.updateMatrixWorld(true);
    for (const letter of artwork.group.children) {
      expect(new THREE.Box3().setFromObject(letter).min.y).toBeCloseTo(lighting.floor.position.y, 5);
    }
  }
  artwork.dispose(); lighting.dispose();
});

it("writes glass depth and casts shadows onto floor particles drawn before the lettering", async () => {
  const { createFloorGold } = await import("./floorGold");
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 52));
  const particles = createFloorGold(floor);
  const artwork = createWelcomeGlass();
  for (const letter of artwork.group.children as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>[]) {
    expect(letter.material.depthWrite).toBe(true);
    expect(letter.castShadow).toBe(true);
    expect(particles.mesh.renderOrder).toBeLessThan(letter.renderOrder);
  }
  expect(particles.mesh.receiveShadow).toBe(true);
  artwork.dispose(); particles.dispose(); floor.geometry.dispose();
});

it("starts as unlit glass, ignites after one second and completes without flashing", () => {
  const artwork = createWelcomeGlass();
  const letter = artwork.group.children[0] as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>;
  expect(letter.material.userData.textGlow.value).toBe(0);
  expect(letter.getObjectByName("incandescent-filament")!.visible).toBe(false);
  artwork.update(.99);
  expect(letter.material.userData.textGlow.value).toBe(0);
  artwork.update(1.25);
  expect(letter.material.userData.textGlow.value).toBeGreaterThan(0);
  expect(letter.material.userData.textGlow.value).toBeLessThan(.45);
  artwork.update(2);
  expect(letter.material.userData.textGlow.value).toBeCloseTo(.45);
  const lights: THREE.Light[] = [];
  artwork.group.traverse(object => { if (object instanceof THREE.Light) lights.push(object); });
  expect(lights).toHaveLength(0);
  artwork.dispose();
});

it("keeps the inner contour visible through glass and uses partial coverage for a light shadow", () => {
  const artwork = createWelcomeGlass();
  for (const letter of artwork.group.children as THREE.Mesh[]) {
    const shadow = letter.customDepthMaterial as THREE.MeshDepthMaterial;
    expect(shadow.alphaMap).toBeTruthy();
    expect(shadow.alphaTest).toBeGreaterThan(.7);
    letter.getObjectByName("incandescent-filament")!.traverse(object => {
      if (object instanceof THREE.Mesh) expect(object.renderOrder).toBeLessThan(letter.renderOrder);
    });
  }
  artwork.update(1, true);
  expect((artwork.group.children[0] as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>).material.userData.textGlow.value).toBeCloseTo(.45);
  artwork.dispose();
});

it("has varying curved normals on the faces, rather than a uniform flat refraction", () => {
  const artwork = createWelcomeGlass();
  const letter = artwork.group.children[0] as THREE.Mesh<THREE.ExtrudeGeometry>;
  const normals = letter.geometry.getAttribute("normal");
  const faceNormals = Array.from({ length: normals.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(normals, i)).filter(normal => normal.z > .95 && normal.z < 1);
  expect(faceNormals.some(normal => normal.x > .04)).toBe(true);
  expect(faceNormals.some(normal => normal.x < -.04)).toBe(true);
  expect(faceNormals.every(normal => Math.abs(normal.length() - 1) < .001)).toBe(true);
  artwork.dispose();
});

it("drives the refraction and edge appearance with the sole envelope spotlight", () => {
  const artwork = createWelcomeGlass();
  const light = new THREE.SpotLight("#ffe6b2", 600, 32, .6, .75, 1.4);
  light.position.set(-7, 9, 7); light.target.position.set(0, -.8, 5);
  artwork.setSceneLight(light);
  const material = (artwork.group.children[0] as THREE.Mesh).material;
  const shader = { ...THREE.ShaderLib.basic, uniforms: {} };
  material.onBeforeCompile(shader, {});
  expect(shader.uniforms.uKeyIntensity.value).toBe(600);
  expect(shader.uniforms.uKeyColor.value.getHexString()).toBe("ffe6b2");
  light.intensity = 0; artwork.setSceneLight(light);
  expect(shader.uniforms.uKeyIntensity.value).toBe(0);
  expect(shader.fragmentShader).toContain("outgoingLight *= uKeyColor");
  artwork.group.traverse(object => expect(object instanceof THREE.Light).toBe(false));
  artwork.dispose();
});
