import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import rubik from "./assets/welcome-rubik.json";
import { createWelcomeGlass } from "./welcomeGlass";
import { DEFAULT_TEXT_LIGHT } from "./textLightSettings";

it("uses actual Rubik outlines with natural lowercase heights, baseline and shallow depth", () => {
  const artwork = createWelcomeGlass();
  artwork.setTextLight({ ...DEFAULT_TEXT_LIGHT, letterCase: "lower" });
  const font = new FontLoader().parse(rubik);
  expect(artwork.group.children.map(child => child.name).join("")).toBe("welcome");
  for (const letter of artwork.group.children as THREE.Mesh<THREE.ExtrudeGeometry>[]) {
    expect(rubik.glyphs[letter.name as keyof typeof rubik.glyphs]).toBeDefined();
    expect(letter.geometry).toBeInstanceOf(THREE.ExtrudeGeometry);
    letter.geometry.computeBoundingBox();
    const box = letter.geometry.boundingBox!;
    expect(box.min.y).toBeCloseTo(0, 5);
    if (letter.name === "l") expect(box.max.y).toBeCloseTo(1.75, 5);
    else expect(box.max.y).toBeLessThan(1.5);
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

it("uses the actual scene background with zero UV distortion", () => {
  const artwork = createWelcomeGlass();
  artwork.group.traverse(object => {
    if (object instanceof THREE.PointLight) expect(object.castShadow).toBe(false);
    if (!(object instanceof THREE.Mesh) || object.parent !== artwork.group) return;
    const material = object.material as THREE.MeshBasicMaterial;
    expect(material).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(material.envMap).toBeNull();
    expect(material.refractionRatio).toBe(1);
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

it("captures the actual scene without lettering and restores renderer state on failure", () => {
  const artwork = createWelcomeGlass();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const previous = new THREE.WebGLRenderTarget(8, 8);
  const renderer = {
    getDrawingBufferSize: (size: THREE.Vector2) => size.set(800, 600),
    getRenderTarget: () => previous,
    getPixelRatio: () => 1,
    getViewport: (rect: THREE.Vector4) => rect.set(0, 0, 800, 600),
    getScissor: (rect: THREE.Vector4) => rect.set(0, 0, 800, 600),
    getScissorTest: () => false,
    setRenderTarget: vi.fn(), setViewport: vi.fn(), setScissor: vi.fn(), setScissorTest: vi.fn(),
    render: vi.fn(() => { expect(artwork.group.children.every(letter => letter.layers.mask === 0)).toBe(true);
      expect(camera.layers.isEnabled(2)).toBe(true);
      expect(artwork.group.children.every(letter => letter.getObjectByName("luminous-text-core")!.layers.test(camera.layers))).toBe(true);
      artwork.group.traverse(object => { if (object instanceof THREE.PointLight) expect(object.layers.test(camera.layers)).toBe(true); }); throw new Error("capture failed"); }),
  };
  expect(() => artwork.captureBackground(renderer as unknown as THREE.WebGLRenderer, scene, camera)).toThrow("capture failed");
  expect(renderer.render).toHaveBeenCalledWith(scene, camera);
  expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(previous);
  expect(artwork.group.visible).toBe(true);
  expect(camera.layers.mask).toBe(1);
  expect(artwork.group.children.every(letter => letter.layers.mask === 1)).toBe(true);
  const target = renderer.setRenderTarget.mock.calls[0][0] as THREE.WebGLRenderTarget;
  expect([target.width, target.height]).toEqual([800, 600]);
  const release = vi.spyOn(target, "dispose");
  artwork.dispose(); expect(release).toHaveBeenCalled(); previous.dispose();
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
    expect(letter.material.refractionRatio).toBe(1);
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

it("writes glass depth without an artificial shadow on floor particles", async () => {
  const { createFloorGold } = await import("./floorGold");
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 52));
  const particles = createFloorGold(floor);
  const artwork = createWelcomeGlass();
  for (const letter of artwork.group.children as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>[]) {
    expect(letter.material.depthWrite).toBe(true);
    expect(letter.castShadow).toBe(false);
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
  artwork.group.traverse(object => { if (object instanceof THREE.PointLight && object.name === "welcome-contour-spill") lights.push(object); });
  expect(lights).toHaveLength(7);
  expect(lights.every(light => !light.visible && light.intensity === 0)).toBe(true);
  artwork.dispose();
});

it("keeps the inner contour visible without casting a synthetic glass shadow", () => {
  const artwork = createWelcomeGlass();
  for (const letter of artwork.group.children as THREE.Mesh[]) {
    expect(letter.castShadow).toBe(false);
    expect(letter.customDepthMaterial).toBeUndefined();
    letter.getObjectByName("incandescent-filament")!.traverse(object => {
      if (object instanceof THREE.Mesh) expect(object.renderOrder).toBeLessThan(letter.renderOrder);
    });
  }
  artwork.update(1, true);
  expect((artwork.group.children[0] as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>).material.userData.textGlow.value).toBeCloseTo(.45);
  artwork.dispose();
});

it("has no artificial curvature on the front faces for the zero-distortion test", () => {
  const artwork = createWelcomeGlass();
  const letter = artwork.group.children[0] as THREE.Mesh<THREE.ExtrudeGeometry>;
  const normals = letter.geometry.getAttribute("normal");
  const faceNormals = Array.from({ length: normals.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(normals, i)).filter(normal => normal.z > .99999);
  expect(faceNormals.length).toBeGreaterThan(0);
  expect(faceNormals.every(normal => normal.x === 0 && normal.y === 0 && normal.z === 1)).toBe(true);
  expect(faceNormals.every(normal => Math.abs(normal.length() - 1) < .001)).toBe(true);
  artwork.dispose();
});

it("keeps the scene spotlight separate from self-emitting contours", () => {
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
  expect(shader.fragmentShader).toContain("outgoingLight += edgeGlow;");
  artwork.group.traverse(object => { if (object instanceof THREE.PointLight) expect(object.intensity).toBe(0); });
  artwork.dispose();
});

it("keeps the refracted background direction unchanged across the front face", () => {
  const artwork = createWelcomeGlass();
  const letter = artwork.group.children[0] as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>;
  const normals = letter.geometry.getAttribute("normal");
  const incident = new THREE.Vector3(.2, -.1, -1).normalize();
  const ratio = letter.material.refractionRatio;
  let checked = 0;
  for (let i = 0; i < normals.count; i++) {
    const normal = new THREE.Vector3().fromBufferAttribute(normals, i);
    if (normal.z < .999) continue;
    const dot = incident.dot(normal);
    const k = 1 - ratio * ratio * (1 - dot * dot);
    const refracted = incident.clone().multiplyScalar(ratio).addScaledVector(normal, -(ratio * dot + Math.sqrt(k))).normalize();
    expect(incident.angleTo(refracted)).toBeLessThan(.0000001);
    checked++;
  }
  expect(checked).toBeGreaterThan(0);
  artwork.dispose();
});

it("changes screen-space distortion without replacing the background or geometry", () => {
  const artwork = createWelcomeGlass();
  const letter = artwork.group.children[0] as THREE.Mesh;
  const shader = { ...THREE.ShaderLib.basic, uniforms: {} };
  letter.material.onBeforeCompile(shader, {});
  const background = shader.uniforms.uSceneTexture.value;
  const geometry = letter.geometry;
  expect(shader.uniforms.uDistortion.value).toBe(DEFAULT_TEXT_LIGHT.distortion);
  artwork.setTextLight({ intensity: 1, glow: .45, diffusion: .038, color: "#d8bd7e", distortion: 0 });
  expect(shader.uniforms.uDistortion.value).toBe(0);
  artwork.setTextLight({ intensity: 1, glow: .45, diffusion: .038, color: "#d8bd7e", distortion: 2 });
  expect(shader.uniforms.uDistortion.value).toBe(2);
  expect(shader.uniforms.uSceneTexture.value).toBe(background);
  expect(letter.geometry).toBe(geometry);
  artwork.dispose();
});

 it("lights nearby surfaces from the letters even with the scene spotlight disabled", () => {
  const artwork = createWelcomeGlass();
  const light = new THREE.SpotLight(0xffffff, 0);
  artwork.setSceneLight(light);
  const emitters: THREE.PointLight[] = [];
  artwork.group.traverse(object => { if (object instanceof THREE.PointLight && object.name === "welcome-contour-spill") emitters.push(object); });
  expect(emitters).toHaveLength(7);
  expect(emitters.every(source => source.intensity === 0)).toBe(true);
  artwork.update(2);
  artwork.setTextLight({ extraLight: true, intensity: 1, glow: .6, diffusion: .08, color: "#ffbf70" });
  expect(emitters.every(source => source.intensity > 0 && source.distance === 0 && source.color.getHexString() === "ffbf70")).toBe(true);
  artwork.setTextLight({ intensity: 0, glow: .6, diffusion: .08, color: "#ffbf70" });
  expect(emitters.every(source => source.intensity === 0)).toBe(true);
  const releases = emitters.map(source => vi.spyOn(source, "dispose"));
  artwork.dispose();
  releases.forEach(release => expect(release).toHaveBeenCalled());
});

it("emits in all directions without a local cutoff and scales linearly with text intensity", () => {
  const artwork = createWelcomeGlass();
  artwork.update(2);
  const emitters: THREE.PointLight[] = [];
  artwork.group.traverse(object => { if (object instanceof THREE.PointLight && object.name === "welcome-contour-spill") emitters.push(object); });
  const settings = { extraLight: true, intensity: .5, glow: .45, diffusion: .038, color: "#ffbf70" };
  artwork.setTextLight(settings);
  const initial = emitters.map(light => light.intensity);
  expect(initial.every(value => value >= .5)).toBe(true);
  artwork.setTextLight({ ...settings, intensity: 1 });
  emitters.forEach((light, i) => {
    expect(light).toBeInstanceOf(THREE.PointLight);
    expect(light.distance).toBe(0); // Three.js: no artificial range cutoff in any direction.
    expect(light.decay).toBe(2);
    expect(light.intensity).toBeCloseTo(initial[i] * 2);
    const letter = light.parent as THREE.Mesh;
    const box = letter.geometry.boundingBox!;
    expect(light.position.z).toBeGreaterThan(box.min.z);
    expect(light.position.z).toBeLessThan(box.max.z);
    expect(light.position.y).toBeGreaterThanOrEqual(box.min.y);
    expect(light.position.y).toBeLessThanOrEqual(box.max.y);
  });
  const sceneLight = new THREE.SpotLight("#4080ff", 600);
  artwork.setSceneLight(sceneLight);
  expect(sceneLight.intensity).toBe(600);
  expect(sceneLight.color.getHexString()).toBe("4080ff");
  expect(emitters.every(source => source.color.getHexString() === "ffbf70")).toBe(true);
  artwork.setTextLight({ ...settings, intensity: 0 });
  expect(emitters.every(source => source.intensity === 0)).toBe(true);
  expect(sceneLight.intensity).toBe(600);
  artwork.dispose();
});

it("switches casing, releases old letters and resizes while keeping the floor and ignition", () => {
  const artwork = createWelcomeGlass();
  const camera = new THREE.PerspectiveCamera(36, 2, .1, 60); camera.position.z = 10.5;
  artwork.resize(camera); artwork.update(2);
  const width = () => new THREE.Box3().setFromObject(artwork.group).getSize(new THREE.Vector3()).x;
  const initialWidth = width();
  const oldGeometry = (artwork.group.children[0] as THREE.Mesh).geometry;
  const release = vi.spyOn(oldGeometry, "dispose");
  for (const [letterCase, word] of [["upper", "WELCOME"], ["title", "Welcome"], ["lower", "welcome"]] as const) {
    artwork.setTextLight({ intensity: 1, glow: .45, diffusion: .038, color: "#ffbf70", letterCase, fontSize: 100 });
    expect(artwork.group.children.map(letter => letter.name).join("")).toBe(word);
    expect(new THREE.Box3().setFromObject(artwork.group).min.y).toBeCloseTo(-2.65);
    const letter = artwork.group.children[0] as THREE.Mesh;
    expect(letter.material.userData.textGlow.value).toBeCloseTo(.45);
  }
  expect(release).toHaveBeenCalledTimes(1);
  const geometry = (artwork.group.children[0] as THREE.Mesh).geometry;
  artwork.setTextLight({ intensity: 1, glow: .45, diffusion: .038, color: "#ffbf70", fontSize: 50 });
  expect(width()).toBeCloseTo(initialWidth / 2);
  expect((artwork.group.children[0] as THREE.Mesh).geometry).toBe(geometry);
  artwork.dispose();
});

it("moves glass and its lights together without rebuilding and keeps position after casing and resize", () => {
  const artwork = createWelcomeGlass();
  const camera = new THREE.PerspectiveCamera(36, 2, .1, 60); camera.position.z = 10.5;
  artwork.resize(camera);
  const letter = artwork.group.children[0] as THREE.Mesh;
  const emitter = letter.getObjectByName("welcome-contour-spill")!;
  const before = emitter.getWorldPosition(new THREE.Vector3());
  const geometry = letter.geometry;
  const settings = { intensity: 1, glow: .45, diffusion: .038, color: "#ffbf70", positionX: 2, positionY: 3, positionZ: -2 };
  artwork.setTextLight(settings);
  expect(artwork.group.position.x).toBe(2);
  expect(artwork.group.position.y).toBeCloseTo(.35);
  expect(artwork.group.position.z).toBeCloseTo(-1.65);
  expect(emitter.getWorldPosition(new THREE.Vector3()).sub(before).toArray()).toEqual([2, 3, -2]);
  expect(letter.geometry).toBe(geometry);
  artwork.setTextLight({ ...settings, letterCase: "upper" });
  artwork.resize(camera);
  expect(artwork.group.position.x).toBe(2);
  expect(artwork.group.position.y).toBeCloseTo(.35);
  expect(artwork.group.position.z).toBeCloseTo(-1.65);
  artwork.setTextLight({ ...settings, positionX: 0, positionY: 0, positionZ: 0 });
  expect(artwork.group.position.toArray()).toEqual([0, -2.65, .35]);
  artwork.dispose();
});

it("keeps filament glow without dynamic lights and makes extra illumination optional", () => {
  const artwork = createWelcomeGlass(); artwork.update(2);
  const points: THREE.PointLight[] = [];
  artwork.group.traverse(object => { if (object instanceof THREE.PointLight) points.push(object); });
  expect(points).toHaveLength(7);
  expect(points.every(source => !source.visible && source.intensity === 0)).toBe(true);
  const letter = artwork.group.children[0] as THREE.Mesh;
  const glow = letter.material.userData.textGlow.value;
  expect(glow).toBeGreaterThan(0);
  const settings = { intensity: 1, glow: .45, diffusion: .038, color: "#ffbf70", extraLight: true };
  artwork.setTextLight(settings);
  expect(points.every(light => light.visible && light.intensity === 8)).toBe(true);
  artwork.setTextLight({ ...settings, extraLight: false });
  expect(points.every(light => !light.visible && light.intensity === 0)).toBe(true);
  expect(letter.material.userData.textGlow.value).toBe(glow);
  artwork.dispose();
});

it("exports cached finite wire segments for every casing and follows text movement", () => {
  const artwork = createWelcomeGlass(); artwork.update(2);
  const settings = { intensity: 1, glow: .45, diffusion: .038, color: "#ffbf70" };
  for (const letterCase of ["lower", "upper", "title"] as const) {
    artwork.setTextLight({ ...settings, letterCase });
    const emission = artwork.getEmission();
    expect(emission.segments.length).toBeGreaterThan(50);
    expect(emission.segments.length).toBeLessThanOrEqual(128);
    expect(artwork.getEmission().segments).toBe(emission.segments);
    const first = emission.segments[0].a.clone();
    artwork.setTextLight({ ...settings, letterCase, positionX: 1 });
    expect(artwork.getEmission().segments[0].a.x).toBeCloseTo(first.x + 1);
    artwork.setTextLight({ ...settings, letterCase, filamentLighting: false });
    expect(artwork.getEmission().enabled).toBe(false);
  }
  artwork.dispose();
});


it("contains a separate luminous extruded glyph inside every glass shell", () => {
  const artwork = createWelcomeGlass();
  const cores: THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>[] = [];
  for (const letter of artwork.group.children as THREE.Mesh[]) {
    const core = letter.getObjectByName("luminous-text-core") as THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>;
    expect(core).toBeInstanceOf(THREE.Mesh);
    expect(core.geometry).toBeInstanceOf(THREE.ExtrudeGeometry);
    expect(core.geometry).not.toBe(letter.geometry);
    letter.geometry.computeBoundingBox(); core.geometry.computeBoundingBox();
    const bounds = core.geometry.boundingBox!.clone().applyMatrix4(core.matrix);
    expect(letter.geometry.boundingBox!.containsBox(bounds)).toBe(true);
    expect(core.visible).toBe(false);
    cores.push(core);
  }
  artwork.update(2);
  cores.forEach(core => expect(core.visible).toBe(true));
  artwork.setTextLight({ color: "#ffbf70", intensity: 2, glow: .8 });
  cores.forEach(core => expect(core.material.color.r).toBeGreaterThan(1));
  artwork.setTextLight({ intensity: 0 });
  cores.forEach(core => expect(core.visible).toBe(false));
  const releases = cores.flatMap(core => [vi.spyOn(core.geometry, "dispose"), vi.spyOn(core.material, "dispose")]);
  artwork.dispose();
  releases.forEach(release => expect(release).toHaveBeenCalledOnce());
});
