import * as THREE from "three";

/** Paper keeps the stage spotlight, excluding optional point lights belonging to the text. */
export function createCardPaperMaterial() {
  const material = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: .7 });
  material.onBeforeCompile = shader => {
    const lighting = THREE.ShaderChunk.lights_fragment_begin;
    const pointStart = lighting.indexOf("#if ( NUM_POINT_LIGHTS");
    const spotStart = lighting.indexOf("#if ( NUM_SPOT_LIGHTS");
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_begin>",
      lighting.slice(0, pointStart) + lighting.slice(spotStart));
  };
  material.customProgramCacheKey = () => "invitation-paper-stage-light-v1";
  return material;
}
