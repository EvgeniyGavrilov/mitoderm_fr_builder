import * as THREE from "three";

/** Inset gold foil outlines: exact paper contour, no displaced silhouette. */
export function createGoldTrim(envelope: THREE.Group, hinge: THREE.Group) {
  function border(name: string, outline: THREE.Vector2[], inset: THREE.Vector2[], parent: THREE.Group, layer: number) {
    const shape = new THREE.Shape(outline);
    shape.holes.push(new THREE.Path(inset));
    const material = new THREE.MeshPhysicalMaterial({
      color: 0xc49b42, metalness: 0.78, roughness: 0.16,
      clearcoat: 1, clearcoatRoughness: 0.1,
      emissive: 0xc9a24b, emissiveIntensity: 0.1,
      side: THREE.DoubleSide, polygonOffset: true,
      polygonOffsetFactor: 0, polygonOffsetUnits: -24,
    });
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
    mesh.name = name; mesh.renderOrder = layer; parent.add(mesh); return mesh;
  }
  const v = (x: number, y: number) => new THREE.Vector2(x, y);
  const bodyTrim = border("bodyGoldTrim",
    [v(-2.25,-1.4),v(2.25,-1.4),v(2.25,1.4),v(-2.25,1.4)],
    [v(-2.236,-1.386),v(-2.236,1.386),v(2.236,1.386),v(2.236,-1.386)], envelope, 4.5);
  const flapOutline = [v(-2.25,0),v(0,-1.73),v(2.25,0)];
  const centre = v(0,-1.73/3);
  const flapInset = flapOutline.map((point) => point.clone().sub(centre).multiplyScalar(0.98).add(centre)).reverse();
  const flapTrim = border("flapGoldTrim", flapOutline, flapInset, hinge, 5);
  const glint = new THREE.PointLight(0xffedbd, 0, 8, 2);
  glint.position.set(-2.8, 1.6, 2.2); envelope.add(glint);
  return { bodyTrim, flapTrim, glint,
    update(progress: number) {
      const opening = Math.max(0, Math.min(1, progress / 0.28));
      glint.position.x = -2.8 + 5.6 * opening;
      glint.intensity = opening > 0 && opening < 1 ? 18 * Math.sin(Math.PI * opening) : 0;
    },
  };
}
