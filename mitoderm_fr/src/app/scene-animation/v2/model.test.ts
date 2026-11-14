import { expect, it } from 'vitest';
import { initialTimeline, newTrack, parseTimeline, putTrack, sampleTrack, stepStart, withAnchors, validateClip, savePreset, deletePreset } from './model';
import { defaultOrbit, defaultBezier } from '../motion';
import type { AnimationClip } from '../model';

const move = (id: string, from: number, to: number): AnimationClip => ({ id, name: id, duration: 1000, easing: 'linear', frames: [{ at: 0, values: { x: from } }, { at: 1, values: { x: to } }] });

it('overwrites a preset and all assigned instances by id, preserving other presets and continuity', () => {
  const project = initialTimeline();
  project.anchors = ['a', 'b', 'c', 'd'].map(id => ({ id, name: id, selector: `#${id}`, edge: 'start', viewport: 0 }));
  const first = move('first', 0, 5), shared = move('shared', 0, 10), unrelated = { ...shared, id: 'copy' };
  project.presets = [first, shared, unrelated];
  project.tracks = [{ ...newTrack('box'), steps: { a: first, b: shared, c: shared } }, { ...newTrack('text'), steps: { a: shared, b: unrelated } }];
  const next = savePreset(project, { ...move('shared', 5, 25), name: 'Updated' });
  expect(next.presets).toHaveLength(3); expect(next.tracks[0].steps.b.name).toBe('Updated');
  expect(next.tracks[1].steps.a.name).toBe('Updated'); expect(next.tracks[1].steps.b).toEqual(unrelated);
  expect(sampleTrack(next.tracks[0], next.anchors, 1, 0).x).toBe(5);
  expect(sampleTrack(next.tracks[0], next.anchors, 1, 1).x).toBe(25);
  expect(sampleTrack(next.tracks[0], next.anchors, 2, 0).x).toBe(25);
  expect(project.tracks[0].steps.b).toEqual(shared);
  const removed = deletePreset(next, 'shared');
  expect(removed.presets.map(clip => clip.id)).toEqual(['first', 'copy']);
  expect(removed.tracks[0].steps).toEqual({ a: first }); expect(removed.tracks[1].steps).toEqual({ b: unrelated });
  for (const progress of [0, .5, 1]) expect(sampleTrack(removed.tracks[0], removed.anchors, 1, progress).x).toBe(5);
  expect(stepStart(removed.tracks[0], removed.anchors, 2).x).toBe(5);
  expect(next.tracks[0].steps.b).toBeDefined();
});
function fixture() {
  const project = initialTimeline();
  project.anchors.splice(1, 0, { id: 'middle', name: 'Middle', selector: '#middle', edge: 'start', viewport: 0 });
  const track = { ...newTrack('card'), steps: { header: move('a', 0, 5), middle: move('b', -20, -18) } };
  return { project: putTrack(project, track), track };
}
it('joins two clips with different origins without jumps, including reverse seeking', () => {
  const { project, track } = fixture();
  expect(sampleTrack(track, project.anchors, 0, 1)).toEqual(sampleTrack(track, project.anchors, 1, 0));
  expect(sampleTrack(track, project.anchors, 1, 1).x).toBe(7);
  expect(sampleTrack(track, project.anchors, 1, .5).x).toBe(6);
  expect(sampleTrack(track, project.anchors, 0, .5).x).toBe(2.5);
  track.steps.header = move('a', 0, 9);
  expect(stepStart(track, project.anchors, 1).x).toBe(9);
  expect(sampleTrack(track, project.anchors, 1, 1).x).toBe(11);
});
it('holds empty steps and makes inserted and deleted intervals empty for every object', () => {
  const { project, track } = fixture();
  delete track.steps.middle;
  expect(sampleTrack(track, project.anchors, 1, .8).x).toBe(5);
  const inserted = withAnchors(project, [project.anchors[0], { ...project.anchors[1], id: 'inserted' }, ...project.anchors.slice(1)]);
  expect(inserted.tracks[0].steps).toEqual({});
  const removed = withAnchors(fixture().project, [project.anchors[0], project.anchors[2]]);
  expect(removed.tracks[0].steps).toEqual({});
  expect(project.presets.length).toBeGreaterThan(0);
});
it('allows one owner per object and rejects duplicate tracks at the import boundary', () => {
  const { project, track } = fixture();
  expect(putTrack(project, { ...track, source: 'new-event' }).tracks).toHaveLength(1);
  expect(() => parseTimeline(JSON.stringify({ ...project, tracks: [track, track] }))).toThrow();
  expect(() => parseTimeline(JSON.stringify({ ...project, tracks: [{ ...track, steps: { missing: move('bad', 0, 1) } }] }))).toThrow();
  expect(() => validateClip({ ...move('a', 0, 1), name: '  ' })).toThrow(/имя/);
  expect(parseTimeline(JSON.stringify(project))).toEqual(project);
});
it.each([defaultOrbit(), defaultBezier()])('rebases exact paths and preserves ten full turns without a boundary jump ($type)', path => {
  const { project, track } = fixture();
  track.steps.middle = { ...move('path', 0, 1), path, spin: { axis: 'z', startAngle: 37, turns: 10 } };
  expect(sampleTrack(track, project.anchors, 1, 0)).toEqual(sampleTrack(track, project.anchors, 0, 1));
  expect(sampleTrack(track, project.anchors, 1, 1).rz).toBe(3600);
});
it('chains scale multiplicatively and carries material channels through an otherwise empty step', () => {
  const { project, track } = fixture();
  track.steps.header.frames = [{ at: 0, values: { sx: 1, opacity: 1 } }, { at: 1, values: { sx: 2, opacity: .5 } }];
  track.steps.middle.frames = [{ at: 0, values: { sx: 1 } }, { at: 1, values: { sx: 3 } }];
  expect(sampleTrack(track, project.anchors, 1, 0)).toEqual(sampleTrack(track, project.anchors, 0, 1));
  expect(sampleTrack(track, project.anchors, 1, 1)).toMatchObject({ sx: 6, opacity: .5 });
});
