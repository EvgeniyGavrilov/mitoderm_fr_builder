import * as THREE from "three";

/** Two parallel inset edges give the foil a constant physical width. */
export function createGoldEdgeGeometry(a: THREE.Vector2, tip: THREE.Vector2, b: THREE.Vector2, width = 0.014) {
  const cross = (u: THREE.Vector2, v: THREE.Vector2) => u.x * v.y - u.y * v.x;
  const intersect = (p: THREE.Vector2, u: THREE.Vector2, q: THREE.Vector2, v: THREE.Vector2) =>
    p.clone().addScaledVector(u, cross(q.clone().sub(p), v) / cross(u, v));
  const first = tip.clone().sub(a), second = b.clone().sub(tip), base = b.clone().sub(a);
  const inward = (d: THREE.Vector2) => new THREE.Vector2(-d.y, d.x).normalize().multiplyScalar(width);
  const firstInset = a.clone().add(inward(first)), secondInset = tip.clone().add(inward(second));
  const innerA = intersect(firstInset, first, a, base);
  const innerTip = intersect(firstInset, first, secondInset, second);
  const innerB = intersect(secondInset, second, a, base);
  const geometry = new THREE.ShapeGeometry(new THREE.Shape([a, tip, b, innerB, innerTip, innerA]));
  const positions = geometry.getAttribute("position"), colors = [];
  const altitude = cross(base, tip.clone().sub(a));
  for (let i = 0; i < positions.count; i++) {
    const point = new THREE.Vector2(positions.getX(i), positions.getY(i));
    const t = THREE.MathUtils.clamp(cross(base, point.sub(a)) / altitude, 0, 1);
    // Linear-light modulation fades the same gold into the dark paper at the base.
    const brightness = THREE.MathUtils.lerp(0.08, 1, t);
    colors.push(brightness, brightness, brightness);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Inset gold foil outlines: exact paper contour, no displaced silhouette. */
export function createGoldTrim(envelope: THREE.Group, hinge: THREE.Group) {
  const v = (x: number, y: number) => new THREE.Vector2(x, y);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xc49b42, metalness: 0.78, roughness: 0.16,
    clearcoat: 1, clearcoatRoughness: 0.1,
    emissive: 0xc9a24b, emissiveIntensity: 0, vertexColors: true,
    side: THREE.FrontSide, polygonOffset: true,
    polygonOffsetFactor: 0, polygonOffsetUnits: -24,
  });
  const flapTrim = new THREE.Mesh(createGoldEdgeGeometry(v(-2.25,0), v(0,-1.73), v(2.25,0)), material);
  flapTrim.name = "flapGoldTrim"; flapTrim.renderOrder = 5; hinge.add(flapTrim);
  function addPanelTrim(name: string, a: THREE.Vector2, tip: THREE.Vector2, b: THREE.Vector2, layer: number) {
    const foil = material.clone();
    // Stay above this panel but beneath the next overlapping paper layer.
    foil.polygonOffsetUnits = -4 * layer - 1;
    const trim = new THREE.Mesh(createGoldEdgeGeometry(a, tip, b), foil);
    trim.name = `${name}GoldTrim`; trim.renderOrder = layer + 0.1;
    envelope.getObjectByName(name)!.add(trim);
  }
  addPanelTrim("left", v(-2.25,-1.4), v(0.25,-0.35), v(-2.25,1.4), 2);
  addPanelTrim("right", v(2.25,1.4), v(-0.25,-0.35), v(2.25,-1.4), 3);
  addPanelTrim("bottom", v(2.25,-1.28), v(0,0.18), v(-2.25,-1.28), 4);
  const glint = new THREE.PointLight(0xffedbd, 0, 8, 2);
  glint.position.set(-2.8, 1.6, 2.2); envelope.add(glint);
  return { flapTrim, glint,
    update(progress: number) {
      const opening = Math.max(0, Math.min(1, progress / 0.28));
      glint.position.x = -2.8 + 5.6 * opening;
      glint.intensity = opening > 0 && opening < 1 ? 18 * Math.sin(Math.PI * opening) : 0;
    },
  };
}
