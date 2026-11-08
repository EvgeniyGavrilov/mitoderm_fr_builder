import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { createSceneBridge } from './sceneBridge';
import { emptyProject } from './model';

function fixture() {
  const scene = new THREE.Scene(), envelope = new THREE.Group(), flap = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  envelope.position.set(2, 3, 0); envelope.rotation.z = .3; flap.position.set(0, 2, 1); envelope.add(flap); scene.add(envelope);
  const bridge = createSceneBridge(scene, [{ id: 'envelope', name: 'Envelope', object: envelope }], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  bridge.api.addObject!({ id: 'asset-group', name: 'New group', kind: 'group', settings: { x: 5, y: -2 } });
  return { scene, envelope, flap, bridge, api: bridge.api };
}
function world(object: THREE.Object3D) { object.updateWorldMatrix(true, false); return object.matrixWorld.elements.slice(); }
function sameMatrix(a: number[], b: number[]) { a.forEach((value, index) => expect(value).toBeCloseTo(b[index], 8)); }
it('moves existing scene objects without changing their ids, world pose or procedural local coordinates', () => {
  const { bridge, api, flap, envelope } = fixture();
  const before = world(flap), local = flap.position.toArray();
  api.reparent!('envelope/0', 'asset-group');
  sameMatrix(world(flap), before); expect(flap.position.toArray()).toEqual(local);
  expect(api.objects().find(item => item.id === 'envelope/0')).toMatchObject({ parentId: 'asset-group', depth: 1 });
  expect(api.objects().filter(item => item.id === 'envelope/0')).toHaveLength(1);
  // Procedural code continues to address the same local pivot, without reset or accumulation.
  flap.rotation.x = .5; api.configure({ ...emptyProject(), objects: { 'asset-group': { x: 3 }, 'envelope/0': { ry: 90 } } });
  for (let i = 0; i < 3; i++) { bridge.prepare(i); bridge.apply(); expect(flap.rotation.x).toBe(.5); expect(flap.rotation.y).toBeCloseTo(Math.PI / 2); }
  api.setEnabled(false); expect(flap.rotation.y).toBe(0); expect(flap.rotation.x).toBe(.5);
  bridge.dispose(); expect(flap.parent).toBe(envelope); expect(envelope.children).toEqual([flap]);
});
it('rejects cycles without altering the hierarchy', () => {
  const { bridge, api } = fixture();
  api.reparent!('asset-group', 'envelope');
  const snapshot = api.hierarchy!();
  expect(() => api.reparent!('envelope', 'asset-group')).toThrow(/потомка/);
  expect(() => api.reparent!('envelope', 'envelope/0')).toThrow();
  expect(api.hierarchy!()).toEqual(snapshot);
  const invalid = { version: 1 as const, placements: [{ id: 'envelope', parentId: 'asset-group', matrix: new THREE.Matrix4().toArray() }] };
  expect(() => api.restoreHierarchy!(invalid)).toThrow(/циклы/);
  expect(api.hierarchy!()).toEqual(snapshot); bridge.dispose();
});
it('round-trips the hierarchy and dissolves a deleted group without deleting authored children', () => {
  const first = fixture(), position = world(first.flap);
  first.api.reparent!('envelope/0', 'asset-group');
  const snapshot = first.api.hierarchy!(); first.bridge.dispose();
  const next = fixture(); next.api.restoreHierarchy!(snapshot);
  sameMatrix(world(next.flap), position);
  const dispose = vi.spyOn(next.flap.geometry, 'dispose');
  next.api.removeObject!('asset-group');
  sameMatrix(world(next.flap), position);
  expect(next.api.objects().find(item => item.id === 'envelope/0')).toMatchObject({ parentId: null, depth: 0 });
  expect(next.api.hierarchy!().placements.every(item => item.parentId !== 'asset-group')).toBe(true);
  expect(dispose).not.toHaveBeenCalled(); next.bridge.dispose(); expect(next.flap.parent).toBe(next.envelope);
});
it('uses current ancestry for hidden and solo states after regrouping', () => {
  const { bridge, api, flap } = fixture();
  api.reparent!('envelope/0', 'asset-group');
  api.setHidden!(['envelope']); bridge.prepare(0); bridge.apply();
  for (let node: THREE.Object3D | null = flap; node; node = node.parent) expect(node.visible).toBe(true);
  api.setHidden!(['asset-group']); bridge.prepare(1); bridge.apply();
  expect(bridge.api.objects().find(item => item.id === 'asset-group')?.group).toBe(true);
  api.setSolo!('envelope/0'); bridge.prepare(2); bridge.apply();
  for (let node: THREE.Object3D | null = flap; node; node = node.parent) expect(node.visible).toBe(true);
  bridge.dispose();
});
it('wraps two siblings at the target level and persists the group name', () => {
  const { bridge, api, envelope, flap } = fixture();
  const peer = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); envelope.add(peer);
  const entries = api.objects(), peerId = entries.find(item => item.id === 'envelope/1')!.id;
  const before = world(flap), peerBefore = world(peer);
  const id = api.groupObjects!('envelope/0', peerId);
  expect(api.objects().find(item => item.id === id)).toMatchObject({ group: true, parentId: 'envelope', depth: 1 });
  for (const child of ['envelope/0', peerId]) expect(api.objects().find(item => item.id === child)).toMatchObject({ parentId: id, depth: 2 });
  sameMatrix(world(flap), before); sameMatrix(world(peer), peerBefore);
  api.renameGroup!(id, '  Детали  ');
  expect(api.addedObjects!().find(item => item.id === id)?.name).toBe('Детали');
  expect(api.objects().find(item => item.id === id)?.name).toBe('Детали');
  expect(() => api.groupObjects!('envelope', peerId)).toThrow();
  expect(() => api.groupObjects!(peerId, peerId)).toThrow();
  expect(api.addedObjects!()).toHaveLength(2);
  bridge.dispose();
});
it('allows nesting in a mesh and restoring it without changing positions or ids', () => {
  const { bridge, api, flap } = fixture();
  const before = world(flap);
  api.reparent!('asset-group', 'envelope/0');
  const saved = api.hierarchy!();
  expect(api.objects().find(item => item.id === 'asset-group')).toMatchObject({ parentId: 'envelope/0', depth: 2 });
  sameMatrix(world(flap), before);
  bridge.dispose();
  const next = fixture(); next.api.restoreHierarchy!(saved);
  expect(next.api.objects().find(item => item.id === 'asset-group')?.parentId).toBe('envelope/0');
  expect(() => next.api.reparent!('envelope', 'asset-group')).toThrow();
  next.bridge.dispose();
});
