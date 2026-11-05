import { expect, it } from 'vitest';
import { initialTimeline, newTrack, parseTimeline, putTrack, sampleTrack, stepStart, withAnchors, validateClip } from './model';
import { defaultOrbit, defaultBezier } from '../motion';
import type { AnimationClip } from '../model';

const move = (id: string, from: number, to: number): AnimationClip => ({ id, name: id, duration: 1000, easing: 'linear', frames: [{ at: 0, values: { x: from } }, { at: 1, values: { x: to } }] });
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
