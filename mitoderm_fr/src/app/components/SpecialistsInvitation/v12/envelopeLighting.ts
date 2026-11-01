import * as THREE from "three";

/** A warm overhead spotlight and a matte stage receiving actual model shadows. */
export function createStageLighting(scene: THREE.Scene, envelope: THREE.Object3D, card: THREE.Mesh) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 52),
    new THREE.MeshStandardMaterial({ color: 0x141315, roughness: 0.96, metalness: 0.08 }),
  );
  floor.name = "stage-floor";
  floor.rotation.x = -Math.PI / 2;
  // Below the envelope even after it moves down to reveal the DOM card.
  floor.position.set(0, -2.65, -2);
  floor.receiveShadow = true;
  scene.add(floor);

  const ambient = new THREE.AmbientLight(0xd8bd7e, 0.18); scene.add(ambient);
  const key = new THREE.SpotLight(0xffe6b2, 118, 32, 0.64, 0.75, 1.4);
  key.position.set(-1.8, 5.5, 5);
  key.target.position.set(0, -0.3, 0);
  key.castShadow = true;
  key.shadow.intensity = 0.72;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 28;
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.015;
  scene.add(key, key.target);

  const edge = new THREE.PointLight(0xf6f3ec, 8, 18); edge.position.set(4, 1, 2); scene.add(edge);
  const warm = new THREE.PointLight(0xc9a24b, 5, 18); warm.position.set(-4, -1, 3); scene.add(warm);
  envelope.traverse((object) => {
    // Transparent logo quads must not cast rectangular shadows.
    if (object instanceof THREE.Mesh) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      object.castShadow = materials.every((material) => !material.transparent);
      // The flat pocket receives the moving flap shadow. Keep the two-sided
      // flap itself out of shadow reception to avoid a seam from self-shadowing.
      object.receiveShadow = object.castShadow && !object.name.startsWith("flap");
    }
  });
  card.castShadow = true;
  return { key, floor, dispose() { key.shadow.dispose(); } };
}
