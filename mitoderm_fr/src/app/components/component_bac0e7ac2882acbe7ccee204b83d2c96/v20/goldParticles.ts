import * as THREE from "three";

/** Camera-local gold flakes. Time is accumulated only while the scene is visible. */
export function createGoldParticles(camera: THREE.PerspectiveCamera) {
  const count = 96;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xe6b94f, metalness: 0.88, roughness: 0.22,
    clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide,
    emissive: 0xc7952d, emissiveIntensity: 0.16,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = "falling-gold";
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  camera.add(mesh);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  // Stable irregular distribution without changing on resize or rerender.
  const fraction = (n: number) => n - Math.floor(n);
  const flakes = Array.from({ length: count }, (_, i) => ({
    x: fraction((i + 1) * 0.61803398875) * 1.94 - 0.97,
    phase: fraction((i + 1) * 0.754877666),
    duration: 32 + fraction((i + 1) * 0.41421356) * 26,
    size: 0.005 + fraction((i + 1) * 0.7320508) * 0.01,
    spin: 0.3 + fraction((i + 1) * 0.271828) * 0.5,
  }));
  function update(seconds: number) {
    flakes.forEach((flake, i) => {
      const phase = flake.phase * Math.PI * 2;
      const y = 1.1 - fraction(flake.phase + seconds / flake.duration) * 2.2;
      const x = flake.x + Math.sin(seconds * 0.24 + phase) * 0.035;
      dummy.position.set(x, y, 0.5).applyMatrix4(camera.projectionMatrixInverse);
      dummy.position.multiplyScalar(5 / -dummy.position.z);
      dummy.rotation.set(seconds * flake.spin + phase, seconds * flake.spin * 0.7 + phase, seconds * 0.15 + phase);
      dummy.scale.set(flake.size, flake.size * 1.55, flake.size);
      dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      // Slow warm-to-pale glints supplement the actual moving specular reflection.
      const glint = Math.pow(Math.max(0, Math.sin(seconds * 1.3 + phase)), 12);
      color.setRGB(0.7 + glint * 0.3, 0.48 + glint * 0.48, 0.16 + glint * 0.58);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  update(0);
  return {
    mesh, update,
    dispose() { mesh.removeFromParent(); mesh.dispose(); geometry.dispose(); material.dispose(); },
  };
}
