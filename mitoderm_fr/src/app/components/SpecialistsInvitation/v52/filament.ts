import * as THREE from "three";
import { DEFAULT_TEXT_LIGHT, normalizeTextLight, type TextLightSettings } from "./textLightSettings";

const outlines = new WeakMap<THREE.Shape, THREE.Vector2[][]>();
function rings(shape: THREE.Shape) {
  let cached = outlines.get(shape);
  if (!cached) { cached = [shape.getPoints(32), ...shape.holes.map(hole => hole.getPoints(32))]; outlines.set(shape, cached); }
  return cached;
}
function insideRing(point: THREE.Vector2, ring: THREE.Vector2[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
export function insideGlyph(point: THREE.Vector2, shapes: THREE.Shape[]) {
  return shapes.some(shape => {
    const [outer, ...holes] = rings(shape);
    return insideRing(point, outer) && !holes.some(hole => insideRing(point, hole));
  });
}

/** Inset wires follow the actual font strokes, away from the centre and the edge. */
export function createFilament(shapes: THREE.Shape[]) {
  const group = new THREE.Group(); group.name = "incandescent-filament";
  const wire = new THREE.MeshBasicMaterial({
    color: 0xd8bd7e, toneMapped: true, transparent: true, opacity: .9, depthWrite: false,
  });
  const geometries: THREE.TubeGeometry[] = [];
  const samples: THREE.Vector2[] = [];
  const emissionPaths: THREE.CurvePath<THREE.Vector3>[] = [];
  for (const shape of shapes) for (const [contourIndex, contour] of [shape, ...shape.holes].entries()) {
    const boundary = contour.getSpacedPoints(240).slice(0, -1);
    const inset = boundary.map((point, index) => {
      const tangent = boundary[(index + 1) % boundary.length].clone().sub(boundary[(index - 1 + boundary.length) % boundary.length]).normalize();
      const normal = new THREE.Vector2(-tangent.y, tangent.x);
      for (const distance of [.025, .018, .01, .004]) for (const sign of [1, -1]) {
        const candidate = point.clone().addScaledVector(normal, distance * sign);
        if (insideGlyph(candidate, shapes)) return candidate;
      }
      return point.clone();
    });
    // Linear segments densely sample the original Beziers without spline overshoot.
    const paths: THREE.CurvePath<THREE.Vector3>[] = [];
    let path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < inset.length; i++) {
      const a = inset[i], b = inset[(i + 1) % inset.length];
      // At narrow acute corners, interrupt the wire instead of crossing outside glass.
      const contained = Array.from({ length: 33 }, (_, step) => a.clone().lerp(b, step / 32))
        .every(point => insideGlyph(point, shapes));
      if (!contained) {
        if (path.curves.length) paths.push(path);
        path = new THREE.CurvePath<THREE.Vector3>();
        continue;
      }
      path.add(new THREE.LineCurve3(new THREE.Vector3(a.x, a.y, .0225), new THREE.Vector3(b.x, b.y, .0225)));
      samples.push(a, b);
    }
    if (path.curves.length) paths.push(path);
    for (const curve of paths) {
      emissionPaths.push(curve);
      const geometry = new THREE.TubeGeometry(curve, Math.max(16, curve.curves.length * 3), .0023, 6, false);
      geometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, wire); mesh.renderOrder = -.5; // Before transparent glass writes depth, after the floor scatter.
      mesh.userData.contour = contourIndex === 0 ? "outer" : "inner";
      group.add(mesh);
    }
  }
  // Uniform arc-length quadrature of the same curves used for visible wires.
  const lengths = emissionPaths.map(path => path.getLength());
  const totalLength = lengths.reduce((sum, length) => sum + length, 0);
  const lightSamples = totalLength > 0 ? Array.from({ length: 8 }, (_, index) => {
    let distance = totalLength * (index + .5) / 8;
    for (let i = 0; i < emissionPaths.length; i++) {
      if (distance <= lengths[i] || i === emissionPaths.length - 1) return emissionPaths[i].getPointAt(Math.min(1, distance / lengths[i]));
      distance -= lengths[i];
    }
    return new THREE.Vector3();
  }) : [];
  const lineSegments = emissionPaths.flatMap((path, index) => {
    const count = Math.max(1, Math.round(12 * lengths[index] / totalLength));
    const points = path.getSpacedPoints(count);
    return points.slice(1).map((b, i) => ({ a: points[i], b }));
  });
  // A local emission map softly lights only the glass near the filament.
  const bounds = new THREE.Box2().setFromPoints(shapes.flatMap(shape => shape.getPoints(32)));
  const size = bounds.getSize(new THREE.Vector2());
  const resolution = 96;
  const pixels = new Uint8Array(resolution * resolution * 4);
  const distances = new Float32Array(resolution * resolution);
  for (let y = 0; y < resolution; y++) for (let x = 0; x < resolution; x++) {
    const px = bounds.min.x + x / (resolution - 1) * size.x;
    const py = bounds.min.y + y / (resolution - 1) * size.y;
    let distance2 = Infinity;
    for (const point of samples) distance2 = Math.min(distance2, (px - point.x) ** 2 + (py - point.y) ** 2);
    distances[y * resolution + x] = distance2;
  }
  const glow = new THREE.DataTexture(pixels, resolution, resolution, THREE.RGBAFormat);
  glow.magFilter = glow.minFilter = THREE.LinearFilter;
  glow.repeat.set(1 / size.x, 1 / size.y);
  glow.offset.set(-bounds.min.x / size.x, -bounds.min.y / size.y);
  glow.needsUpdate = true;
  let lastDiffusion = -1;
  const setLight = (input: TextLightSettings) => {
    const settings = normalizeTextLight(input);
    wire.color.set(settings.color).multiplyScalar(settings.intensity);
    group.visible = settings.intensity > 0;
    if (lastDiffusion !== settings.diffusion) {
      for (let i = 0; i < distances.length; i++) {
        const value = Math.round(255 * Math.exp(-distances[i] / settings.diffusion ** 2));
        pixels.set([value, value, value, 255], i * 4);
      }
      lastDiffusion = settings.diffusion;
      glow.needsUpdate = true;
    }
  };
  setLight(DEFAULT_TEXT_LIGHT);
  return { group, glow, lightSamples, lineSegments, setLight, dispose() {
    group.removeFromParent(); geometries.forEach(geometry => geometry.dispose()); wire.dispose(); glow.dispose();
  } };
}
