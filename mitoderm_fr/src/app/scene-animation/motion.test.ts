import { expect, it } from 'vitest';
import { cubicBezierEase, defaultOrbit, defaultBezier, samplePath, splitBezier, type MotionPath } from './motion';
import { AnimationPlayer, emptyProject, parseProject, sampleClip, type AnimationClip } from './model';
const clip: AnimationClip = { id: 'orbit', name: 'Orbit', duration: 1000, easing: 'linear', frames: [{ at: 0, values: {} }, { at: 1, values: {} }] };
const close = (actual: number[], expected: number[]) => actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 6));
it.each(['xy', 'xz', 'yz'] as const)('follows an exact circle in the %s plane and supports backwards scrubbing', plane => {
  const path = { ...defaultOrbit(), plane, radii: [2, 2] as [number, number] };
  close(samplePath(path, 0), plane === 'yz' ? [0, 2, 0] : [2, 0, 0]);
  close(samplePath(path, .25), plane === 'xy' ? [0, 2, 0] : [0, 0, 2]);
  close(samplePath(path, 1), samplePath(path, 0));
  close(samplePath(path, .25), samplePath(path, .25));
});
it('supports a tilted translated ellipse, reverse orbits and a helix', () => {
  const path = { ...defaultOrbit(), center: [1, 2, 3] as [number, number, number], radii: [2, 1] as [number, number], rotation: [90, 0, 0] as [number, number, number], turns: -2, rise: 4 };
  close(samplePath(path, 0), [3, 2, 3]);
  close(samplePath(path, .125), [1, 1.5, 2]);
  close(samplePath(path, 1), [3, -2, 3]);
});
it('inverts the Bezier x coordinate for CSS-compatible timing, with exact endpoints and overshoot', () => {
  expect(cubicBezierEase([.42, 0, 1, 1], .5)).toBeCloseTo(.3153568, 6);
  expect(cubicBezierEase([0, 0, 1, 1], .37)).toBeCloseTo(.37, 6);
  expect(cubicBezierEase([.2, 1.5, .8, 1.5], .7)).toBeGreaterThan(1);
  expect(cubicBezierEase([0, 1, 0, 1], 0)).toBe(0);
  expect(cubicBezierEase([1, 0, 1, 0], 1)).toBe(1);
});
it('samples 3D Bezier handles and splits a segment without changing its shape', () => {
  const path = defaultBezier();
  close(samplePath(path, 0), path.nodes[0].point);
  close(samplePath(path, 1), path.nodes[1].point);
  const split = splitBezier(path, 0);
  for (let i = 0; i <= 20; i++) close(samplePath(split, i / 20), samplePath(path, i / 20));
  const closed = { ...path, closed: true };
  close(samplePath(closed, 1), samplePath(closed, 0));
});
it('maps approximately equal distances to equal progress steps for a nonuniform Bezier', () => {
  const path: MotionPath = { type: 'bezier', closed: false, constantSpeed: true, nodes: [{ point: [0, 0, 0], in: [0, 0, 0], out: [0, 0, 0] }, { point: [10, 0, 0], in: [-9, 0, 0], out: [0, 0, 0] }] };
  for (const p of [0, .1, .5, .9, 1]) expect(samplePath(path, p)[0]).toBeCloseTo(p * 10, 3);
});
it('combines one orbit with ten unwrapped spins and independent cubic easing', () => {
  const circular = { ...clip, path: defaultOrbit(), spin: { axis: 'y' as const, turns: 10, startAngle: 0 } };
  expect(sampleClip(circular, .5).ry).toBe(1800);
  expect(sampleClip(circular, 1).ry).toBe(3600);
  expect(sampleClip({ ...circular, timing: [.42, 0, 1, 1] }, .5).ry).toBeCloseTo(3600 * .3153568, 3);
  expect(sampleClip(circular, .25).ry).toBe(900);
});
it('round trips motion documents and rejects malformed optional motion data', () => {
  const valid = { ...emptyProject(), clips: [{ ...clip, path: defaultBezier(), spin: { axis: 'y', turns: 10, startAngle: 0 }, timing: [.42, 0, 1, 1] }] };
  expect(parseProject(JSON.stringify(valid))).toEqual(valid);
  for (const patch of [{ timing: [2, 0, 1, 1] }, { timing: [0, 0, 1] }, { spin: { axis: 'w', turns: 1, startAngle: 0 } }, { path: { ...defaultOrbit(), radii: [-1, 2] } }, { path: { ...defaultOrbit(), rotation: [0, null, 0] } }, { path: { ...defaultBezier(), nodes: [] } }, { path: { ...defaultBezier(), nodes: [{ point: [0, 0, 0] }, {}] } }]) {
    expect(() => parseProject(JSON.stringify({ ...valid, clips: [{ ...valid.clips[0], ...patch }] }))).toThrow();
  }
});
it('uses the same path for external progress and events and preserves explicit starts', () => {
  const player = new AnimationPlayer();
  player.setProject({ ...emptyProject(), clips: [{ ...clip, path: defaultOrbit() }], bindings: [{ id: 'e', clipId: clip.id, targetId: 'box', driver: 'event', source: 'go', start: 0, end: 1, enabled: true, fromCurrent: true }] });
  player.emit('go', 0);
  expect(player.evaluate(0).box).toEqual(sampleClip(player.project.clips[0], 0));
  expect(player.evaluate(250).box).toEqual(sampleClip(player.project.clips[0], .25));
});
