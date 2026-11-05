import { describe, expect, it } from 'vitest';
import { emptyProject, parseProject, sampleClip, AnimationPlayer, type AnimationClip } from './model';
const clip: AnimationClip = { id: 'move', name: 'Move', duration: 1000, easing: 'linear', frames: [{ at: 0, values: { x: 0, ry: 0 } }, { at: .5, values: { x: 4, ry: 90 } }, { at: 1, values: { x: 10, ry: 180 } }] };
describe('portable scene animations', () => {
  it('samples endpoints, waypoints and reverse external progress deterministically', () => {
    expect(sampleClip(clip, -1)).toEqual({ x: 0, ry: 0 });
    expect(sampleClip(clip, .75)).toEqual({ x: 7, ry: 135 });
    expect(sampleClip(clip, .25)).toEqual({ x: 2, ry: 45 });
    expect(sampleClip(clip, 2)).toEqual({ x: 10, ry: 180 });
  });
  it('round trips projects and rejects malformed, unsafe and dangling data', () => {
    const project = { ...emptyProject(), clips: [clip] };
    expect(parseProject(JSON.stringify(project))).toEqual(project);
    for (const value of [{ ...project, version: 2 }, { ...project, clips: [{ ...clip, duration: 0 }] }, { ...project, clips: [{ ...clip, frames: [{ at: 1, values: { x: 2 } }] }] }, { ...project, objects: { floor: { nonsense: 2 } } }, { ...project, bindings: [{ id: 'b', clipId: 'missing', targetId: 'floor', driver: 'event', source: 'go', start: 0, end: 1, enabled: true }] }]) {
      expect(() => parseProject(JSON.stringify(value))).toThrow();
    }
  });
  it('runs events, holds the end, retriggers, and gives the latest event priority', () => {
    const player = new AnimationPlayer();
    player.setProject({ ...emptyProject(), clips: [clip], bindings: ['first', 'second'].map((id) => ({ id, clipId: 'move', targetId: 'box', driver: 'event', source: id, start: 0, end: 1, enabled: true })) });
    expect(player.evaluate(100).box).toBeUndefined();
    player.emit('first', 100);
    expect(player.evaluate(350).box.x).toBe(2);
    expect(player.evaluate(1200).box.x).toBe(10);
    player.emit('second', 1200);
    expect(player.evaluate(1450).box.x).toBe(2);
    player.emit('first', 1450);
    expect(player.evaluate(1450).box.x).toBe(0);
  });
  it('maps named progress ranges, isolates channels, and removes deleted overrides', () => {
    const player = new AnimationPlayer();
    player.setProject({ ...emptyProject(), objects: { box: { y: 3 } }, clips: [clip], bindings: [{ id: 'p', clipId: clip.id, targetId: 'box', driver: 'progress', source: 'upload', start: .2, end: .8, enabled: true }] });
    player.setProgress('upload', .5);
    expect(player.evaluate(0).box.x).toBeCloseTo(4);
    expect(player.evaluate(0).box.ry).toBeCloseTo(90);
    expect(player.evaluate(0).box.y).toBe(3);
    player.setProgress('upload', .2);
    expect(player.evaluate(0).box.x).toBe(0);
    player.setProject(emptyProject());
    expect(player.evaluate(0)).toEqual({});
  });
  it('scrubs scroll anchors backwards and triggers entry only on crossing', () => {
    const player = new AnimationPlayer();
    player.setProject({ ...emptyProject(), clips: [clip], anchors: [{ id: 'product', name: 'Product', selector: '#product' }], bindings: [{ id: 's', clipId: clip.id, targetId: 'box', driver: 'scroll', source: 'product', start: 0, end: 1, enabled: true }] });
    expect(player.evaluate(0, { product: .75 }).box.x).toBe(7);
    expect(player.evaluate(0, { product: .25 }).box.x).toBe(2);
    expect(player.evaluate(0, {}).box).toBeUndefined();
  });
});
it('does not let a future scroll anchor override the currently visible product', () => {
  const player = new AnimationPlayer();
  player.setProject({ ...emptyProject(), clips: [clip], anchors: [{ id: 'one', name: 'One', selector: '#one' }, { id: 'two', name: 'Two', selector: '#two' }], bindings: ['one', 'two'].map(id => ({ id, clipId: 'move', targetId: 'box', driver: 'scroll', source: id, start: 0, end: 1, enabled: true })) });
  expect(player.evaluate(0, { one: .75, two: -.5 }).box.x).toBe(7);
  expect(player.evaluate(0, { one: 1.5, two: .25 }).box.x).toBe(2);
  expect(player.evaluate(0, { one: .25, two: -.8 }).box.x).toBe(2);
});
it('continues an interrupted event from the current pose when requested', () => {
  const player = new AnimationPlayer();
  player.setProject({ ...emptyProject(), clips: [clip], bindings: [{ id: 'b', clipId: 'move', targetId: 'box', driver: 'event', source: 'go', start: 0, end: 1, enabled: true, fromCurrent: true }] });
  player.emit('go', 0);
  expect(player.evaluate(250).box.x).toBe(2);
  player.emit('go', 250);
  expect(player.evaluate(250).box.x).toBe(2);
  expect(player.evaluate(1250).box.x).toBe(10);
});
it('triggers anchor entry once, retriggers after leaving and respects reduced motion', () => {
  const player = new AnimationPlayer();
  player.setProject({ ...emptyProject(), clips: [clip], anchors: [{ id: 'a', name: 'A', selector: '#a' }], bindings: [{ id: 'b', clipId: 'move', targetId: 'box', driver: 'enter', source: 'a', start: 0, end: 1, enabled: true }] });
  expect(player.evaluate(0, { a: -.1 }).box).toBeUndefined();
  expect(player.evaluate(100, { a: .1 }).box.x).toBe(0);
  expect(player.evaluate(600, { a: .2 }).box.x).toBe(4);
  player.evaluate(700, { a: -1 });
  expect(player.evaluate(800, { a: .1 }).box.x).toBe(0);
  expect(player.evaluate(801, { a: .1 }, true).box.x).toBe(10);
});
