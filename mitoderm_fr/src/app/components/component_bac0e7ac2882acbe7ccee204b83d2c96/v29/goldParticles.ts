import * as THREE from "three";

/** World-space gold volume around the envelope. Only resize reframes its bounds. */
export function createGoldParticles(camera: THREE.PerspectiveCamera) {
  const count = 420;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const opacities = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  opacities.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("instanceOpacity", opacities);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xe6b94f, metalness: 0.88, roughness: 0.22,
    clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide,
    emissive: 0xc7952d, emissiveIntensity: 0.16,
    transparent: true, opacity: 1, depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float instanceOpacity;\nvarying float vParticleOpacity;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvParticleOpacity = instanceOpacity;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vParticleOpacity;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= vParticleOpacity;");
  };
  material.customProgramCacheKey = () => "gold-particle-opacity-v1";
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = "falling-gold";
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  // Stable irregular distribution without changing on resize or rerender.
  const fraction = (n: number) => n - Math.floor(n);
  const flakes = Array.from({ length: count }, (_, i) => ({
    x: fraction((i + 1) * 0.61803398875) * 1.94 - 0.97,
    phase: fraction((i + 1) * 0.754877666),
    duration: 32 + fraction((i + 1) * 0.41421356) * 26,
    size: 0.012 + fraction((i + 1) * 0.7320508) * 0.023,
    z: -6 + fraction((i + 1) * 0.56984029) * 10.5,
    spin: 0.3 + fraction((i + 1) * 0.271828) * 0.5,
    revealDelay: 1 + fraction((i + 1) * 0.217832198) * 2,
  }));
  let bounds: { left: number; right: number; top: number; bottom: number }[] = [];
  const corner = new THREE.Vector3();
  function resize() {
    camera.updateMatrixWorld();
    const atDepth = (x: number, y: number, z: number) => {
      corner.set(x, y, 0.5).unproject(camera).sub(camera.position);
      return corner.multiplyScalar((z - camera.position.z) / corner.z).add(camera.position);
    };
    bounds = flakes.map((flake) => {
      const upper = atDepth(-1.04, 1.08, flake.z);
      const left = upper.x, top = upper.y;
      const lower = atDepth(1.04, -1.08, flake.z);
      return { left, right: lower.x, top, bottom: Math.max(-2.62, lower.y) };
    });
  }
  resize();
  function update(seconds: number, elapsedSeconds = seconds) {
    mesh.visible = elapsedSeconds > 1;
    flakes.forEach((flake, i) => {
      const fade = Math.max(0, Math.min(1, (elapsedSeconds - flake.revealDelay) / 2));
      opacities.setX(i, fade * fade * (3 - 2 * fade));
      const phase = flake.phase * Math.PI * 2;
      // Prefill all depths/heights; reveal is independent of the falling motion.
      const travel = fraction(flake.phase + seconds / flake.duration);
      const volume = bounds[i];
      const y = volume.top - travel * (volume.top - volume.bottom);
      const x = volume.left + (flake.x + 1) * 0.5 * (volume.right - volume.left) + Math.sin(seconds * 0.24 + phase) * 0.08;
      dummy.position.set(x, y, flake.z);
      dummy.rotation.set(seconds * flake.spin + phase, seconds * flake.spin * 0.7 + phase, seconds * 0.15 + phase);
      // Fade by shrinking near the top and floor, so recycling does not pop.
      const size = flake.size * Math.min(1, travel / 0.04, (1 - travel) / 0.06);
      dummy.scale.set(size, size * 1.55, size);
      dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      // Slow warm-to-pale glints supplement the actual moving specular reflection.
      const glint = Math.pow(Math.max(0, Math.sin(seconds * 1.3 + phase)), 12);
      color.setRGB(0.7 + glint * 0.3, 0.48 + glint * 0.48, 0.16 + glint * 0.58);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    opacities.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  update(0);
  return {
    mesh, update, resize,
    dispose() { mesh.removeFromParent(); mesh.dispose(); geometry.dispose(); material.dispose(); },
  };
}
