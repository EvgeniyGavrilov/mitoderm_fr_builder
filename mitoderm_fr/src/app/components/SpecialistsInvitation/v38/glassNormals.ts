import * as THREE from "three";
import { insideGlyph } from "./filament";

/** Vary refraction across a flat glyph without changing its silhouette or proportions. */
export function roundGlassNormals(geometry: THREE.ExtrudeGeometry, shapes: THREE.Shape[]) {
  const contours = shapes.flatMap(shape => [shape, ...shape.holes].map(path => path.getPoints(24)));
  const positions = geometry.getAttribute("position"), normals = geometry.getAttribute("normal");
  const point = new THREE.Vector2(), nearest = new THREE.Vector2(), edge = new THREE.Vector2(), outward = new THREE.Vector2();
  for (let i = 0; i < positions.count; i++) {
    const nz = normals.getZ(i);
    if (Math.abs(nz) < .95) continue;
    point.set(positions.getX(i), positions.getY(i));
    let distance2 = Infinity;
    for (const ring of contours) for (let j = 0; j < ring.length - 1; j++) {
      const a = ring[j], b = ring[j + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const t = THREE.MathUtils.clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / Math.max(1e-12, dx * dx + dy * dy), 0, 1);
      const x = a.x + t * dx, y = a.y + t * dy;
      const d2 = (point.x - x) ** 2 + (point.y - y) ** 2;
      if (d2 < distance2) { distance2 = d2; nearest.set(x, y); edge.set(dx, dy); }
    }
    outward.copy(nearest).sub(point);
    if (outward.lengthSq() < 1e-10) {
      outward.set(edge.y, -edge.x).normalize();
      if (insideGlyph(point.clone().addScaledVector(outward, .001), shapes)) outward.negate();
    } else outward.normalize();
    const bend = .88 * Math.exp(-Math.sqrt(distance2) / .065);
    normals.setXYZ(i, outward.x * bend, outward.y * bend, Math.sign(nz) * Math.sqrt(1 - bend * bend));
  }
  normals.needsUpdate = true;
}
