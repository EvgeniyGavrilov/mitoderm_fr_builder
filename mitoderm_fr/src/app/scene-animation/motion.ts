/** Pure motion math: no renderer or clock dependencies. Coordinates use parent-local units. */
export type Vec3 = [number, number, number];
export type BezierTiming = [number, number, number, number];
export interface OrbitPath {
  type: 'orbit'; plane: 'xy' | 'xz' | 'yz'; center: Vec3; radii: [number, number];
  rotation: Vec3; startAngle: number; turns: number; rise: number; constantSpeed: boolean;
}
export interface BezierNode { point: Vec3; in: Vec3; out: Vec3 }
export interface BezierPath { type: 'bezier'; nodes: BezierNode[]; closed: boolean; constantSpeed: boolean }
export type MotionPath = OrbitPath | BezierPath;
export interface Spin { axis: 'x' | 'y' | 'z'; turns: number; startAngle: number }
export const defaultOrbit = (): OrbitPath => ({ type: 'orbit', plane: 'xy', center: [0, 0, 0], radii: [2, 2], rotation: [0, 0, 0], startAngle: 0, turns: 1, rise: 0, constantSpeed: false });
export const defaultBezier = (): BezierPath => ({ type: 'bezier', closed: false, constantSpeed: false, nodes: [
  { point: [-2, 0, 0], in: [-1, 0, 0], out: [0, 2, 0] },
  { point: [2, 0, 0], in: [0, 2, 0], out: [1, 0, 0] },
] });
const unit = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => a.map((v, i) => v + (b[i] - v) * t) as Vec3;
const add = (a: Vec3, b: Vec3): Vec3 => a.map((v, i) => v + b[i]) as Vec3;
const sub = (a: Vec3, b: Vec3): Vec3 => a.map((v, i) => v - b[i]) as Vec3;
const cubic = (a: number, b: number, c: number, d: number, t: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;

/** Invert x(t), then evaluate y(t); directly evaluating y(progress) is incorrect. */
export function cubicBezierEase([x1, y1, x2, y2]: BezierTiming, progress: number): number {
  const x = unit(progress);
  if (x === 0 || x === 1) return x;
  let low = 0, high = 1;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (cubic(0, x1, x2, 1, middle) < x) low = middle; else high = middle;
  }
  return cubic(0, y1, y2, 1, (low + high) / 2);
}

function rawPath(path: MotionPath, progress: number): Vec3 {
  if (path.type === 'orbit') {
    const angle = (path.startAngle + progress * path.turns * 360) * Math.PI / 180;
    const u = Math.cos(angle) * path.radii[0], v = Math.sin(angle) * path.radii[1], rise = path.rise * progress;
    let [x, y, z] = path.plane === 'xy' ? [u, v, rise] : path.plane === 'xz' ? [u, rise, v] : [rise, u, v];
    // Fixed extrinsic rotations around X, then Y, then Z, about the orbit centre.
    const [rx, ry, rz] = path.rotation.map(value => value * Math.PI / 180);
    [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
    [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
    [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
    return add([x, y, z], path.center);
  }
  const segments = path.closed ? path.nodes.length : path.nodes.length - 1;
  const p = path.closed && (progress < 0 || progress > 1) ? ((progress % 1) + 1) % 1 : progress;
  const scaled = p * segments, index = Math.max(0, Math.min(segments - 1, Math.floor(scaled))), t = scaled - index;
  const a = path.nodes[index], b = path.nodes[(index + 1) % path.nodes.length];
  return a.point.map((v, axis) => cubic(v, v + a.out[axis], b.point[axis] + b.in[axis], b.point[axis], t)) as Vec3;
}

// Projects are immutable. Cache arc-length lookup tables by path identity, never by playback time.
const lengths = new WeakMap<MotionPath, number[]>();
export function pathResolution(path: MotionPath) {
  return Math.min(6400, Math.max(256, path.type === 'orbit' ? Math.ceil(Math.abs(path.turns) * 64) : path.nodes.length * 64));
}
export function samplePath(path: MotionPath, progress: number): Vec3 {
  if (!path.constantSpeed || progress <= 0 || progress >= 1) return rawPath(path, progress);
  let table = lengths.get(path);
  if (!table) {
    const count = pathResolution(path); table = [0];
    let previous = rawPath(path, 0);
    for (let i = 1; i <= count; i++) {
      const point = rawPath(path, i / count);
      table.push(table[i - 1] + Math.hypot(...sub(point, previous))); previous = point;
    }
    lengths.set(path, table);
  }
  const total = table[table.length - 1];
  if (total < 1e-10) return rawPath(path, progress);
  const distance = total * progress;
  let low = 0, high = table.length - 1;
  while (high - low > 1) { const middle = Math.floor((high + low) / 2); if (table[middle] < distance) low = middle; else high = middle; }
  const span = table[high] - table[low];
  return rawPath(path, (low + (span > 0 ? (distance - table[low]) / span : 0)) / (table.length - 1));
}

/** De Casteljau subdivision preserves both halves of the selected cubic exactly. */
export function splitBezier(path: BezierPath, segment: number): BezierPath {
  const count = path.closed ? path.nodes.length : path.nodes.length - 1;
  const index = Math.max(0, Math.min(count - 1, segment));
  const nodes = structuredClone(path.nodes), a = nodes[index], b = nodes[(index + 1) % nodes.length];
  const p0 = a.point, p1 = add(a.point, a.out), p2 = add(b.point, b.in), p3 = b.point;
  const q0 = lerp(p0, p1, .5), q1 = lerp(p1, p2, .5), q2 = lerp(p2, p3, .5);
  const r0 = lerp(q0, q1, .5), r1 = lerp(q1, q2, .5), point = lerp(r0, r1, .5);
  a.out = sub(q0, p0); b.in = sub(q2, p3);
  nodes.splice(index + 1, 0, { point, in: sub(r0, point), out: sub(r1, point) });
  return { ...path, nodes };
}

export function validMotion(path: unknown): path is MotionPath {
  if (!path || typeof path !== 'object') return false;
  const p = path as MotionPath;
  if (typeof p.constantSpeed !== 'boolean') return false;
  if (p.type === 'orbit') return ['xy', 'xz', 'yz'].includes(p.plane) && vector(p.center, 100) && vector(p.rotation, 36000) &&
    Array.isArray(p.radii) && p.radii.length === 2 && p.radii.every(value => finite(value, .001, 100)) &&
    finite(p.startAngle, -36000, 36000) && finite(p.turns, -100, 100) && finite(p.rise, -100, 100);
  return p.type === 'bezier' && typeof p.closed === 'boolean' && Array.isArray(p.nodes) && p.nodes.length >= 2 && p.nodes.length <= 64 &&
    p.nodes.every(node => node && typeof node === 'object' && vector(node.point, 100) && vector(node.in, 200) && vector(node.out, 200) && ['in', 'out'].every(handle => node.point.every((value, axis) => Math.abs(value + node[handle as 'in' | 'out'][axis]) <= 100 + 1e-8)));
}
const finite = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const vector = (value: unknown, limit: number) => Array.isArray(value) && value.length === 3 && value.every(v => finite(v, -limit, limit));
export const validTiming = (value: unknown): value is BezierTiming => Array.isArray(value) && value.length === 4 && value.every((v, i) => i % 2 === 0 ? finite(v, 0, 1) : finite(v, -1, 2));
export const validSpin = (value: unknown): value is Spin => {
  if (!value || typeof value !== 'object') return false;
  const spin = value as Spin;
  return ['x', 'y', 'z'].includes(spin.axis) && finite(spin.turns, -100, 100) && finite(spin.startAngle, -36000, 36000);
};
