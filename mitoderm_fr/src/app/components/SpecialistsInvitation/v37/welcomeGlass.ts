import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import rubik from "./assets/welcome-rubik.json";
import { DEFAULT_TEXT_LIGHT, normalizeTextLight, type TextLightSettings } from "./textLightSettings";
import { createFilament } from "./filament";
import { STAGE_FLOOR_Y } from "./envelopeLighting";

const font = new FontLoader().parse(rubik);

/** Shallow font-shaped glass, refracting the real stage through a local cube map. */
export function createWelcomeGlass() {
  const group = new THREE.Group(); group.name = "welcome-glass";
  group.position.set(0, STAGE_FLOOR_Y, .35);
  const target = new THREE.WebGLCubeRenderTarget(128);
  target.texture.mapping = THREE.CubeRefractionMapping;
  const cubeCamera = new THREE.CubeCamera(.05, 45, target);
  // Same refraction technique as webgl_effects_stereo; Phong preserves scene shadows.
  const glass = new THREE.MeshPhongMaterial({
    color: 0xffffff, envMap: target.texture, refractionRatio: .95,
    combine: THREE.MixOperation, reflectivity: .8,
    transparent: true, opacity: .72, depthWrite: true,
    specular: 0x504838, shininess: 60,
  });
  const geometries: THREE.ExtrudeGeometry[] = [];
  const filaments: ReturnType<typeof createFilament>[] = [];
  const materials: THREE.MeshPhongMaterial[] = [];
  let advance = 0;
  for (const character of "WELCOME") {
    const shapes = font.generateShapes(character, 1);
    const geometry = new THREE.ExtrudeGeometry(shapes, {
      depth: .045, bevelEnabled: true, bevelThickness: .012,
      bevelSize: .006, bevelSegments: 3, curveSegments: 24, steps: 1,
    });
    // Normalize visible cap height with a uniform scale, preserving glyph proportions.
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox!;
    const factor = 1.75 / (bounds.max.y - bounds.min.y);
    const origin = bounds.min.clone();
    geometry.translate(-origin.x, -origin.y, -origin.z);
    geometry.scale(factor, factor, 1);
    geometries.push(geometry);
    const filament = createFilament(shapes);
    filaments.push(filament);
    const letterGlass = glass.clone();
    letterGlass.emissive.set(DEFAULT_TEXT_LIGHT.color);
    letterGlass.emissiveIntensity = DEFAULT_TEXT_LIGHT.glow;
    letterGlass.emissiveMap = filament.glow;
    materials.push(letterGlass);
    const letter = new THREE.Mesh(geometry, letterGlass);
    filament.group.position.set(-origin.x * factor, -origin.y * factor, -origin.z);
    filament.group.scale.set(factor, factor, 1);
    letter.add(filament.group);
    letter.name = character; letter.position.x = advance;
    letter.receiveShadow = true;
    letter.castShadow = true;
    group.add(letter);
    geometry.computeBoundingBox();
    advance += geometry.boundingBox!.max.x + .18;
  }
  const wordWidth = advance - .18;
  for (const letter of group.children) letter.position.x -= wordWidth / 2;
  return {
    group,
    setTextLight(input: TextLightSettings) {
      const settings = normalizeTextLight(input);
      filaments.forEach(filament => filament.setLight(settings));
      materials.forEach(material => {
        material.emissive.set(settings.color);
        material.emissiveIntensity = settings.glow * settings.intensity;
      });
    },
    capture(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
      const visible = group.visible;
      group.visible = false;
      cubeCamera.position.copy(group.position).add(new THREE.Vector3(0, .875 * group.scale.y, .1));
      try { cubeCamera.update(renderer, scene); } finally { group.visible = visible; }
    },
    resize(camera: THREE.PerspectiveCamera) {
      const aspect = camera.view?.enabled ? camera.view.fullWidth / camera.view.fullHeight : camera.aspect;
      const width = 2 * (camera.position.z - group.position.z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect;
      group.scale.setScalar(Math.min(4.5 * 1.08 / wordWidth, width * .88 / wordWidth));
    },
    dispose() {
      group.removeFromParent(); geometries.forEach(geometry => geometry.dispose());
      filaments.forEach(filament => filament.dispose());
      materials.forEach(material => material.dispose()); glass.dispose(); target.dispose();
    },
  };
}
