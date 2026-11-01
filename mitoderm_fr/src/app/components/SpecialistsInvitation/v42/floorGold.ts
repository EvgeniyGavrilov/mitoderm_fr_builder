import * as THREE from "three";

/** Static scatter with selective light-driven glints; positions never change. */
export function createFloorGold(floor: THREE.Object3D, random: () => number = Math.random) {
  const columns = 80, rows = 144;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xe6b94f, metalness: 0.88, roughness: 0.22,
    clearcoat: 1, clearcoatRoughness: 0.12,
    emissiveIntensity: 0,
    transparent: true, opacity: 0.45, depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, columns * rows);
  mesh.name = "floor-gold";
  // Draw the wide transparent scatter before glass; instance centres cannot sort individual flakes.
  mesh.renderOrder = -1;
  mesh.receiveShadow = true;
  const flake = new THREE.Object3D(), color = new THREE.Color();
  const glints: { position: THREE.Vector3; phase: number; strength: number; base: THREE.Color }[] = [];
  // One flake per cell, with independent random position, size, rotation and tint.
  // This avoids both visible rows and large accidental empty patches.
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const index = row * columns + column;
    flake.position.set(
      -14 + (column + 0.1 + random() * 0.8) * 28 / columns,
      -26 + (row + 0.1 + random() * 0.8) * 52 / rows,
      0.003,
    );
    flake.rotation.set(0, 0, random() * Math.PI * 2);
    const size = 0.018 + random() * 0.034;
    flake.scale.set(size, size * (1.1 + random() * 0.6), 1);
    flake.updateMatrix(); mesh.setMatrixAt(index, flake.matrix);
    const brightness = 0.65 + random() * 0.35;
    color.setRGB(brightness, brightness * (0.7 + random() * 0.2), brightness * 0.35);
    mesh.setColorAt(index, color);
    glints.push({ position: flake.position.clone(), phase: random() * Math.PI * 2, strength: random() < 0.4 ? 0 : 0.4 + random() * 0.6, base: color.clone() });
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  mesh.computeBoundingSphere();
  floor.add(mesh);
  const lightPosition = new THREE.Vector3(), aim = new THREE.Vector3(), ray = new THREE.Vector3();
  const paleGold = new THREE.Color(0xffedb0);
  function update(seconds: number, light: THREE.SpotLight) {
    light.getWorldPosition(lightPosition);
    light.target.getWorldPosition(aim); aim.sub(lightPosition).normalize();
    floor.updateWorldMatrix(true, false);
    const outer = Math.cos(light.angle), inner = Math.cos(light.angle * (1 - light.penumbra));
    glints.forEach((glint, i) => {
      ray.copy(glint.position).applyMatrix4(floor.matrixWorld).sub(lightPosition);
      const distance = ray.length();
      const cosine = ray.normalize().dot(aim);
      const cone = inner > outer ? THREE.MathUtils.smoothstep(cosine, outer, inner) : Number(cosine >= outer);
      const attenuation = light.distance > 0 && distance >= light.distance ? 0 : Math.min(1, light.intensity / Math.max(1, distance ** light.decay) / 2);
      const shimmer = Math.pow(Math.max(0, Math.sin(seconds * 1.3 + glint.phase)), 12);
      const amount = cone * attenuation * shimmer * glint.strength;
      color.copy(glint.base).lerp(paleGold, amount).multiplyScalar(1 + amount * 1.5);
      mesh.setColorAt(i, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return {
    mesh, update,
    dispose() { mesh.removeFromParent(); mesh.dispose(); geometry.dispose(); material.dispose(); },
  };
}
