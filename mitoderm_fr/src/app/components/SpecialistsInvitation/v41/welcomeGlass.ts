import * as THREE from "three";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import rubik from "./assets/welcome-rubik.json";
import { DEFAULT_TEXT_LIGHT, normalizeTextLight, type TextLightSettings } from "./textLightSettings";
import { createFilament } from "./filament";
import { roundGlassNormals } from "./glassNormals";
import { STAGE_FLOOR_Y } from "./envelopeLighting";

const font = new FontLoader().parse(rubik);

/** Shallow font-shaped glass, refracting the real stage through a local cube map. */
export function createWelcomeGlass() {
  const group = new THREE.Group(); group.name = "welcome-glass";
  group.position.set(0, STAGE_FLOOR_Y, .35);
  const background = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const backgroundUniforms = {
    uSceneTexture: { value: background.texture },
    uSceneSize: { value: new THREE.Vector2(1, 1) },
    uScenePixelRatio: { value: 1 },
  };
  const glass = new THREE.MeshBasicMaterial({ color: 0xffffff, refractionRatio: 1 });
  const geometries: THREE.ExtrudeGeometry[] = [];
  const filaments: ReturnType<typeof createFilament>[] = [];
  const materials: THREE.MeshBasicMaterial[] = [];
  const sceneUniforms = {
    uKeyPosition: { value: new THREE.Vector3() },
    uKeyDirection: { value: new THREE.Vector3(0, -1, 0) },
    uKeyColor: { value: new THREE.Color() },
    uKeyIntensity: { value: 0 },
    uKeyDecay: { value: 1.4 },
    uKeyDistance: { value: 32 },
    uKeyCone: { value: new THREE.Vector2(.8, .95) },
  };
  let settings = { ...DEFAULT_TEXT_LIGHT }, ignition = 0;
  // Dithered shadow coverage transmits most light instead of casting an opaque silhouette.
  const shadowPixels = new Uint8Array(8 * 8 * 4);
  for (let i = 0; i < 64; i++) {
    const value = ((i * 37) % 64) * 4;
    shadowPixels.set([value, value, value, 255], i * 4);
  }
  const shadowAlpha = new THREE.DataTexture(shadowPixels, 8, 8, THREE.RGBAFormat);
  shadowAlpha.wrapS = shadowAlpha.wrapT = THREE.RepeatWrapping;
  shadowAlpha.repeat.set(32, 32); shadowAlpha.needsUpdate = true;
  const shadowMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: shadowAlpha, alphaTest: .78 });
  const applyInternalLight = () => {
    const active = { ...settings, intensity: settings.intensity * ignition };
    filaments.forEach(filament => filament.setLight(active));
    materials.forEach(material => {
      material.userData.distortion.value = settings.distortion;
      material.userData.textColor.value.set(settings.color);
      material.userData.textGlow.value = settings.glow * active.intensity;
    });
  };
  let advance = 0;
  for (const character of "WELCOME") {
    const shapes = font.generateShapes(character, 1);
    const geometry = new THREE.ExtrudeGeometry(shapes, {
      depth: .045, bevelEnabled: true, bevelThickness: .012,
      bevelSize: .006, bevelSegments: 3, curveSegments: 24, steps: 1,
    });
    const subdivided = new TessellateModifier(.12, 5).modify(geometry);
    geometry.copy(subdivided); subdivided.dispose();
    roundGlassNormals(geometry, shapes);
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
    // Contour illumination is composited into the refracting face, without replacing its material.
    filament.group.traverse(object => { if (object instanceof THREE.Mesh) object.visible = false; });
    const letterGlass = glass.clone();
    const uniforms = {
      uTextColor: { value: new THREE.Color(DEFAULT_TEXT_LIGHT.color) },
      uTextGlow: { value: 0 },
      uDistortion: { value: DEFAULT_TEXT_LIGHT.distortion },
      uTextMap: { value: filament.glow },
      uTextTransform: { value: new THREE.Vector4(filament.glow.repeat.x, filament.glow.repeat.y, filament.glow.offset.x, filament.glow.offset.y) },
    };
    letterGlass.userData.distortion = uniforms.uDistortion;
    letterGlass.userData.textColor = uniforms.uTextColor;
    letterGlass.userData.textGlow = uniforms.uTextGlow;
    letterGlass.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms, sceneUniforms, backgroundUniforms);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vTextUV; varying vec3 vGlassWorldPosition;")
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvTextUV = uv;")
        .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvGlassWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        varying vec2 vTextUV;
        varying vec3 vGlassWorldPosition;
        uniform vec3 uKeyPosition;
        uniform vec3 uKeyDirection;
        uniform vec3 uKeyColor;
        uniform float uKeyIntensity;
        uniform float uKeyDecay;
        uniform float uKeyDistance;
        uniform vec2 uKeyCone;
        uniform sampler2D uSceneTexture;
        uniform vec2 uSceneSize;
        uniform float uScenePixelRatio;
        uniform float uDistortion;
        uniform sampler2D uTextMap;
        uniform vec4 uTextTransform;
        uniform vec3 uTextColor;
        uniform float uTextGlow;`)
        .replace("#include <envmap_fragment>", `
          vec2 glowUV = vTextUV * uTextTransform.xy + uTextTransform.zw;
          vec2 stepUV = vec2(1.0 / 96.0);
          vec2 gradient = vec2(
            texture2D(uTextMap, glowUV + vec2(stepUV.x, 0.0)).r - texture2D(uTextMap, glowUV - vec2(stepUV.x, 0.0)).r,
            texture2D(uTextMap, glowUV + vec2(0.0, stepUV.y)).r - texture2D(uTextMap, glowUV - vec2(0.0, stepUV.y)).r
          );
          vec2 direction = gradient / max(length(gradient), 0.05);
          vec2 offsetUV = direction * uDistortion * uScenePixelRatio / uSceneSize;
          vec2 sceneUV = clamp(gl_FragCoord.xy / uSceneSize + offsetUV, 0.5 / uSceneSize, 1.0 - 0.5 / uSceneSize);
          outgoingLight = texture2D(uSceneTexture, sceneUV).rgb;
          vec3 edgeGlow = texture2D(uTextMap, glowUV).rgb * uTextColor * uTextGlow;
          vec3 fromKey = vGlassWorldPosition - uKeyPosition;
          float lightDistance = max(length(fromKey), 0.01);
          float angleCos = dot(fromKey / lightDistance, uKeyDirection);
          float cone = smoothstep(uKeyCone.x, max(uKeyCone.x + 0.00001, uKeyCone.y), angleCos);
          float cutoff = uKeyDistance > 0.0 ? pow(clamp(1.0 - pow(lightDistance / uKeyDistance, 4.0), 0.0, 1.0), 2.0) : 1.0;
          float energy = uKeyIntensity * cone * cutoff / (4.0 * pow(lightDistance, uKeyDecay));
          outgoingLight += edgeGlow * uKeyColor * (energy / (1.0 + energy));`);
    };
    letterGlass.customProgramCacheKey = () => "welcome-real-scene-subtle-distortion-v2";
    materials.push(letterGlass);
    const letter = new THREE.Mesh(geometry, letterGlass);
    filament.group.position.set(-origin.x * factor, -origin.y * factor, -origin.z);
    filament.group.scale.set(factor, factor, 1);
    letter.add(filament.group);
    letter.name = character; letter.position.x = advance;
    letter.receiveShadow = true;
    letter.castShadow = true;
    letter.customDepthMaterial = shadowMaterial;
    group.add(letter);
    geometry.computeBoundingBox();
    advance += geometry.boundingBox!.max.x + .18;
  }
  const wordWidth = advance - .18;
  for (const letter of group.children) letter.position.x -= wordWidth / 2;
  applyInternalLight();
  return {
    group,
    captureBackground(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
      renderer.getDrawingBufferSize(backgroundUniforms.uSceneSize.value);
      backgroundUniforms.uScenePixelRatio.value = renderer.getPixelRatio();
      const { x: width, y: height } = backgroundUniforms.uSceneSize.value;
      if (background.width !== width || background.height !== height) background.setSize(width, height);
      const previous = renderer.getRenderTarget();
      const viewport = renderer.getViewport(new THREE.Vector4());
      const scissor = renderer.getScissor(new THREE.Vector4());
      const scissorTest = renderer.getScissorTest();
      const visible = group.visible;
      group.visible = false;
      try {
        renderer.setRenderTarget(background);
        renderer.setScissorTest(false);
        renderer.render(scene, camera);
      } finally {
        group.visible = visible;
        renderer.setRenderTarget(previous);
        renderer.setViewport(viewport); renderer.setScissor(scissor); renderer.setScissorTest(scissorTest);
      }
    },
    update(seconds: number, reducedMotion = false) {
      const phase = seconds < 1 ? 0 : reducedMotion ? 1 : THREE.MathUtils.clamp((seconds - 1) / .6, 0, 1);
      const next = phase * phase * (3 - 2 * phase);
      if (next !== ignition) { ignition = next; applyInternalLight(); }
    },
    setSceneLight(light: THREE.SpotLight) {
      light.getWorldPosition(sceneUniforms.uKeyPosition.value);
      light.target.getWorldPosition(sceneUniforms.uKeyDirection.value);
      sceneUniforms.uKeyDirection.value.sub(sceneUniforms.uKeyPosition.value).normalize();
      sceneUniforms.uKeyColor.value.copy(light.color);
      sceneUniforms.uKeyIntensity.value = light.intensity;
      sceneUniforms.uKeyDecay.value = light.decay;
      sceneUniforms.uKeyDistance.value = light.distance;
      sceneUniforms.uKeyCone.value.set(Math.cos(light.angle), Math.cos(light.angle * (1 - light.penumbra)));
    },
    setTextLight(input: TextLightSettings) {
      settings = normalizeTextLight(input);
      applyInternalLight();
    },
    resize(camera: THREE.PerspectiveCamera) {
      const aspect = camera.view?.enabled ? camera.view.fullWidth / camera.view.fullHeight : camera.aspect;
      const width = 2 * (camera.position.z - group.position.z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect;
      group.scale.setScalar(Math.min(4.5 * 1.08 / wordWidth, width * .88 / wordWidth));
    },
    dispose() {
      group.removeFromParent(); geometries.forEach(geometry => geometry.dispose());
      filaments.forEach(filament => filament.dispose());
      materials.forEach(material => material.dispose());
      shadowMaterial.dispose(); shadowAlpha.dispose();
      glass.dispose(); background.dispose();
    },
  };
}
