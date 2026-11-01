import * as THREE from "three";

export type FilamentEmission = {
  segments: { a: THREE.Vector3; b: THREE.Vector3 }[];
  intensity: number; color: string; diffusion: number; enabled: boolean;
};
const CAPACITY = 128;

/** Finite line-source integration, followed by one aggregate material BRDF evaluation. */
export function createFilamentLighting(scene: THREE.Scene, excludedMaterials: readonly THREE.Material[] = []) {
  const excluded = new Set(excludedMaterials);
  const pixels = new Float32Array(CAPACITY * 2 * 4);
  const texture = new THREE.DataTexture(pixels, 2, CAPACITY, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  const uniforms = {
    uFilamentSegments: { value: texture }, uFilamentCount: { value: 0 },
    uFilamentPower: { value: 0 }, uFilamentColor: { value: new THREE.Color() },
    uFilamentRadius: { value: .15 },
  };
  const originals = new Map<THREE.MeshStandardMaterial, { compile: THREE.MeshStandardMaterial["onBeforeCompile"]; key: THREE.MeshStandardMaterial["customProgramCacheKey"] }>();
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!(material instanceof THREE.MeshStandardMaterial) || excluded.has(material) || originals.has(material)) continue;
      const compile = material.onBeforeCompile, key = material.customProgramCacheKey;
      // The default cache key reads onBeforeCompile; evaluate before replacing the hook.
      const previousKey = key.call(material);
      originals.set(material, { compile, key });
      material.onBeforeCompile = (shader, renderer) => {
        compile.call(material, shader, renderer);
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
          uniform sampler2D uFilamentSegments;
          uniform int uFilamentCount;
          uniform float uFilamentPower;
          uniform vec3 uFilamentColor;
          uniform float uFilamentRadius;`)
          .replace("#include <lights_fragment_end>", `
          if (uFilamentPower > 0.0) {
            float filamentEnergy = 0.0;
            vec3 filamentDirection = vec3(0.0);
            for (int filamentIndex = 0; filamentIndex < ${CAPACITY}; filamentIndex++) {
              if (filamentIndex >= uFilamentCount) break;
              float row = (float(filamentIndex) + 0.5) / ${CAPACITY}.0;
              vec3 a = texture2D(uFilamentSegments, vec2(0.25, row)).xyz;
              vec3 b = texture2D(uFilamentSegments, vec2(0.75, row)).xyz;
              vec3 segment = b - a;
              float lineLength = max(length(segment), 0.0001);
              vec3 axis = segment / lineLength;
              vec3 relative = geometryPosition - a;
              float projection = dot(relative, axis);
              float radius2 = uFilamentRadius * uFilamentRadius;
              float distanceToLine = sqrt(max(dot(relative, relative) - projection * projection, 0.0) + radius2);
              // Exact integral of the softened inverse-square kernel over a finite line.
              float energy = max(0.0, (atan((lineLength - projection) / distanceToLine) + atan(projection / distanceToLine)) / distanceToLine);
              vec3 towardLine = a + axis * clamp(projection, 0.0, lineLength) - geometryPosition;
              filamentEnergy += energy;
              filamentDirection += towardLine / max(length(towardLine), 0.001) * energy;
            }
            if (dot(filamentDirection, filamentDirection) > 0.000001) {
              IncidentLight filamentIncident;
              filamentIncident.color = uFilamentColor * filamentEnergy * uFilamentPower;
              filamentIncident.direction = normalize(filamentDirection);
              filamentIncident.visible = true;
              RE_Direct( filamentIncident, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
            }
          }
          #include <lights_fragment_end>`);
      };
      material.customProgramCacheKey = () => `${previousKey}|finite-filament-v1`;
      material.needsUpdate = true;
    }
  });
  let previousSegments: FilamentEmission["segments"] | null = null;
  const previousView = new THREE.Matrix4();
  let totalLength = 0;
  return {
    update(emission: FilamentEmission, camera: THREE.Camera) {
      if (emission.segments.length > CAPACITY) throw new Error("Filament segment capacity exceeded");
      camera.updateMatrixWorld();
      if (previousSegments !== emission.segments || !previousView.equals(camera.matrixWorldInverse)) {
        totalLength = 0;
        const a = new THREE.Vector3(), b = new THREE.Vector3();
        emission.segments.forEach((segment, index) => {
          totalLength += segment.a.distanceTo(segment.b);
          a.copy(segment.a).applyMatrix4(camera.matrixWorldInverse);
          b.copy(segment.b).applyMatrix4(camera.matrixWorldInverse);
          pixels.set([a.x, a.y, a.z, 0, b.x, b.y, b.z, 0], index * 8);
        });
        texture.needsUpdate = true;
        previousSegments = emission.segments;
        previousView.copy(camera.matrixWorldInverse);
      }
      uniforms.uFilamentCount.value = emission.segments.length;
      uniforms.uFilamentPower.value = emission.enabled && totalLength > 0 ? emission.intensity * 56 / totalLength : 0;
      uniforms.uFilamentColor.value.set(emission.color);
      uniforms.uFilamentRadius.value = .08 + emission.diffusion * 2;
    },
    dispose() {
      originals.forEach(({ compile, key }, material) => {
        material.onBeforeCompile = compile; material.customProgramCacheKey = key; material.needsUpdate = true;
      });
      originals.clear(); texture.dispose();
    },
  };
}
