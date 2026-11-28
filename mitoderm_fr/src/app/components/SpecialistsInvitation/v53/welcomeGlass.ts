import * as THREE from "three";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import rubik from "./assets/welcome-rubik.json";
import { DEFAULT_TEXT_LIGHT, normalizeTextLight, type TextLightSettings } from "./textLightSettings";
import { createFilament } from "./filament";
import { roundGlassNormals } from "./glassNormals";
import { STAGE_FLOOR_Y } from "./envelopeLighting";

const font = new FontLoader().parse(rubik);

/** Procedural glass glyphs enclosing smaller, independently emissive solid glyphs. */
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
  const cores: THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshBasicMaterial>[] = [];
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
  const emitters: THREE.PointLight[] = [];
  const applyInternalLight = () => {
    const active = { ...settings, intensity: settings.intensity * ignition };
    filaments.forEach(filament => filament.setLight(active));
    cores.forEach(core => {
      core.visible = active.intensity > 0 && settings.glow > 0;
      core.material.color.set(settings.color).multiplyScalar(active.intensity * settings.glow * 4);
    });
    emitters.forEach(light => {
      light.color.set(settings.color);
      // Omnidirectional emission shares the scene's linear lighting pipeline.
      // No range cutoff: inverse-square falloff reaches objects above/behind the word too.
      const power = active.intensity * settings.glow / DEFAULT_TEXT_LIGHT.glow * 8;
      light.intensity = settings.extraLight ? power : 0;
      // Invisible lights are excluded from Three.js light collection and shader loops.
      light.visible = settings.extraLight && light.intensity > 0;
      light.distance = 0;
    });
    materials.forEach(material => {
      material.userData.distortion.value = settings.distortion;
      material.userData.textColor.value.set(settings.color);
      material.userData.textGlow.value = settings.glow * active.intensity;
    });
  };
  // Use one font scale for the whole word: the ascender in “l” stays taller
  // than x-height letters rather than stretching every lowercase glyph equally.
  const referenceBounds = new THREE.Box2().setFromPoints(
    font.generateShapes("l", 1).flatMap(shape => shape.getPoints(24)),
  );
  const factor = 1.75 / (referenceBounds.max.y - referenceBounds.min.y + .012);
  let cachedEmissionSegments: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  const emissionMatrix = new THREE.Matrix4();
  let emissionDirty = true;
  let wordWidth = 0;
  let viewCamera: THREE.PerspectiveCamera | null = null;
  const fit = () => {
    group.position.set(settings.positionX, STAGE_FLOOR_Y + settings.positionY, .35 + settings.positionZ);
    if (!viewCamera) return;
    const camera = viewCamera;
    const aspect = camera.view?.enabled ? camera.view.fullWidth / camera.view.fullHeight : camera.aspect;
    const width = 2 * (camera.position.z - group.position.z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect;
    group.scale.setScalar(Math.min(4.5 * 1.08 * settings.fontSize / 100 / wordWidth, width * .88 / wordWidth));
  };
  const releaseLetters = () => {
    group.clear();
    cores.splice(0).forEach(core => { core.geometry.dispose(); core.material.dispose(); });
    geometries.splice(0).forEach(geometry => geometry.dispose());
    filaments.splice(0).forEach(filament => filament.dispose());
    materials.splice(0).forEach(material => material.dispose());
    emitters.splice(0).forEach(light => light.dispose());
  };
  const buildLetters = () => {
    releaseLetters();
    let advance = 0;
    const word = settings.letterCase === "upper" ? "WELCOME" : settings.letterCase === "title" ? "Welcome" : "welcome";
    for (const character of word) {
      const shapes = font.generateShapes(character, 1);
      const geometry = new THREE.ExtrudeGeometry(shapes, {
        depth: .045, bevelEnabled: true, bevelThickness: .012,
        bevelSize: .006, bevelSegments: 3, curveSegments: 24, steps: 1,
      });
      const subdivided = new TessellateModifier(.12, 5).modify(geometry);
      geometry.copy(subdivided); subdivided.dispose();
      roundGlassNormals(geometry, shapes);
      // Preserve the shared font scale and align the letter bases with the floor.
      geometry.computeBoundingBox();
      const bounds = geometry.boundingBox!;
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
            // The background pass includes the solid inner glyph. Fresnel reflection
            // and a narrow specular highlight keep the larger clear shell legible.
            vec3 glassNormal = normalize(cross(dFdx(vGlassWorldPosition), dFdy(vGlassWorldPosition)));
            vec3 eye = normalize(cameraPosition - vGlassWorldPosition);
            float fresnel = 0.04 + 0.96 * pow(1.0 - abs(dot(glassNormal, eye)), 5.0);
            vec3 keyRay = normalize(uKeyPosition - vGlassWorldPosition);
            float highlight = pow(abs(dot(glassNormal, normalize(keyRay + eye))), 80.0);
            outgoingLight = outgoingLight * (1.0 - fresnel * 0.25)
              + uKeyColor * min(uKeyIntensity / 600.0, 2.0) * (fresnel * 0.28 + highlight * 0.35);
            vec3 edgeGlow = texture2D(uTextMap, glowUV).rgb * uTextColor * uTextGlow;
            outgoingLight += edgeGlow;`);
      };
      letterGlass.customProgramCacheKey = () => "welcome-glass-solid-core-v52";
      materials.push(letterGlass);
      const letter = new THREE.Mesh(geometry, letterGlass);
      filament.group.position.set(-origin.x * factor, -origin.y * factor, -origin.z);
      filament.group.scale.set(factor, factor, 1);
      letter.add(filament.group);
      // Duplicate the font outline as actual geometry, slightly smaller on every
      // axis and centred inside the shell, including its front/back glass margin.
      const coreGeometry = geometry.clone();
      coreGeometry.computeBoundingBox();
      const coreCenter = coreGeometry.boundingBox!.getCenter(new THREE.Vector3());
      coreGeometry.translate(-coreCenter.x, -coreCenter.y, -coreCenter.z);
      coreGeometry.scale(.92, .92, .42);
      coreGeometry.translate(coreCenter.x, coreCenter.y, coreCenter.z);
      const core = new THREE.Mesh(coreGeometry, new THREE.MeshBasicMaterial({ color: settings.color, toneMapped: false }));
      core.name = "luminous-text-core";
      core.layers.set(2); // Visible only in the refraction capture, never over the shell.
      letter.add(core); cores.push(core);
      letter.name = character; letter.position.x = advance;
      letter.receiveShadow = true;
      // A solid/dithered depth shadow misrepresents clear glass; omit it entirely.
      letter.castShadow = false;
      const emitter = new THREE.PointLight(DEFAULT_TEXT_LIGHT.color, 0, 0, 2);
      emitter.name = "welcome-contour-spill";
      geometry.boundingBox!.getCenter(emitter.position);
      emitter.castShadow = false;
      letter.add(emitter); emitters.push(emitter);
      group.add(letter);
      geometry.computeBoundingBox();
      advance += geometry.boundingBox!.max.x + .18;
    }
    emissionDirty = true;
    wordWidth = advance - .18;
    for (const letter of group.children) letter.position.x -= wordWidth / 2;
    applyInternalLight();
    fit();
  };
  buildLetters();
  return {
    group,
    getEmission() {
      group.updateWorldMatrix(true, true);
      if (emissionDirty || !emissionMatrix.equals(group.matrixWorld)) {
        cachedEmissionSegments = filaments.flatMap(filament => filament.lineSegments.map(({ a, b }) => ({
          a: filament.group.localToWorld(a.clone()), b: filament.group.localToWorld(b.clone()),
        })));
        emissionMatrix.copy(group.matrixWorld); emissionDirty = false;
      }
      return { segments: cachedEmissionSegments, intensity: settings.intensity * ignition * settings.glow / DEFAULT_TEXT_LIGHT.glow,
        color: settings.color, diffusion: settings.diffusion, enabled: settings.filamentLighting };
    },
    captureBackground(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
      renderer.getDrawingBufferSize(backgroundUniforms.uSceneSize.value);
      backgroundUniforms.uScenePixelRatio.value = renderer.getPixelRatio();
      const { x: width, y: height } = backgroundUniforms.uSceneSize.value;
      if (background.width !== width || background.height !== height) background.setSize(width, height);
      const previous = renderer.getRenderTarget();
      const viewport = renderer.getViewport(new THREE.Vector4());
      const scissor = renderer.getScissor(new THREE.Vector4());
      const scissorTest = renderer.getScissorTest();
      // Keep the emitters in both passes so glass sees the same illuminated floor.
      const cameraLayers = camera.layers.mask;
      const layers = group.children.map(letter => letter.layers.mask);
      group.children.forEach(letter => { letter.layers.mask = 0; });
      try {
        camera.layers.enable(2);
        renderer.setRenderTarget(background);
        renderer.setScissorTest(false);
        renderer.render(scene, camera);
      } finally {
        camera.layers.mask = cameraLayers;
        group.children.forEach((letter, index) => { letter.layers.mask = layers[index]; });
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
      const next = normalizeTextLight({ ...input, letterCase: input.letterCase ?? settings.letterCase });
      const caseChanged = next.letterCase !== settings.letterCase;
      settings = next;
      if (caseChanged) buildLetters();
      else { applyInternalLight(); fit(); }
    },
    resize(camera: THREE.PerspectiveCamera) {
      viewCamera = camera;
      fit();
    },
    dispose() {
      group.removeFromParent(); releaseLetters();
      glass.dispose(); background.dispose();
    },
  };
}
