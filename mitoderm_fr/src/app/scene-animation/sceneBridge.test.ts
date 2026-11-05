import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { createSceneBridge, sceneAnimation } from './sceneBridge';
import { emptyProject } from './model';

function fixture() {
  const scene = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: '#ccaa44' }));
  box.position.x = 5; scene.add(box);
  const settings = { speed: 1, density: 100, particleSize: 1 }, wake = vi.fn();
  const bridge = createSceneBridge(scene, [{ id: 'box', name: 'Box', object: box }], wake, settings);
  return { scene, box, bridge, settings, wake };
}
it('gives v2 exclusive playback ownership and draws axes at the selected object center', () => {
  const { scene, box, bridge } = fixture();
  bridge.api.configure({ ...emptyProject(), objects: { box: { x: 50 } } });
  const playback = { evaluate: vi.fn(() => ({ values: { box: { x: 2 } } })), reset: vi.fn(), emit: vi.fn(), setProgress: vi.fn(), isRunning: () => false };
  bridge.api.setPlayback!(playback); bridge.api.showAxes!('box');
  bridge.prepare(0); bridge.apply();
  expect(box.position.x).toBe(7);
  const axes = scene.children.find(child => child instanceof THREE.AxesHelper)!;
  expect(axes.visible).toBe(true); expect(axes.position.x).toBeCloseTo(7);
  bridge.api.emit('open'); expect(playback.emit).toHaveBeenCalledWith('open', expect.any(Number));
  bridge.api.setProgress('upload', .5); expect(playback.setProgress).toHaveBeenCalledWith('upload', .5);
  bridge.api.setEnabled(false); expect(axes.visible).toBe(false); expect(box.position.x).toBe(5);
  expect(playback.reset).toHaveBeenCalled();
  bridge.api.setPlayback!(null); bridge.api.setEnabled(true); bridge.prepare(1); bridge.apply();
  expect(box.position.x).toBe(55);
  bridge.dispose(); expect(scene.children).toEqual([box]);
});
it('disables all overlays, previews and events while keeping the project for re-enabling', () => {
  const { scene, box, bridge, settings } = fixture();
  bridge.api.configure({ ...emptyProject(), objects: { box: { y: -3 }, particles: { speed: 4 } }, clips: [{ id: 'c', name: 'Move', duration: 1000, easing: 'linear', frames: [{ at: 0, values: { x: 0 } }, { at: 1, values: { x: 10 } }] }], bindings: [{ id: 'b', clipId: 'c', targetId: 'box', driver: 'event', source: 'open', start: 0, end: 1, enabled: true }] });
  bridge.api.preview('c', 'box', 1); bridge.api.highlight('box'); bridge.prepare(0); bridge.apply();
  expect(box.position.toArray()).toEqual([15, -3, 0]);
  bridge.api.setEnabled(false);
  expect(box.position.toArray()).toEqual([5, 0, 0]);
  expect(settings.speed).toBe(1);
  bridge.api.preview('c', 'box', 1); bridge.api.emit('open'); bridge.api.highlight('box');
  bridge.prepare(1); bridge.apply();
  expect(bridge.isRunning(1)).toBe(false);
  expect(box.position.toArray()).toEqual([5, 0, 0]);
  expect(scene.children.find(child => child instanceof THREE.Box3Helper)?.visible).toBe(false);
  bridge.api.setEnabled(true); bridge.prepare(2); bridge.apply();
  expect(box.position.toArray()).toEqual([5, -3, 0]);
  bridge.dispose();
});
it('overlays the current procedural pose without accumulating offsets and restores on removal', () => {
  const { box, bridge } = fixture();
  bridge.api.configure({ ...emptyProject(), objects: { box: { x: 2, ry: 90, sx: 2 } } });
  for (let i = 0; i < 100; i++) { bridge.prepare(i); bridge.apply(); expect(box.position.x).toBe(7); expect(box.scale.x).toBe(2); }
  bridge.restoreBase(); box.position.x = 9;
  bridge.prepare(100); bridge.apply(); expect(box.position.x).toBe(11);
  bridge.api.configure(emptyProject()); bridge.prepare(101); bridge.apply();
  expect(box.position.x).toBe(9); expect(box.rotation.y).toBe(0); expect(box.scale.x).toBe(1);
  bridge.dispose();
});
it('isolates shared materials and restores opacity, transparency and colors', () => {
  const { box, bridge } = fixture();
  const original = box.material;
  const sibling = new THREE.Mesh(box.geometry, original);
  bridge.api.configure({ ...emptyProject(), objects: { box: { opacity: .3, red: 0, roughness: .1 } } });
  bridge.prepare(0); bridge.apply();
  expect(box.material.opacity).toBe(.3); expect(box.material.transparent).toBe(true);
  expect(sibling.material).toBe(original); expect(original.opacity).toBe(1);
  bridge.api.configure(emptyProject()); bridge.prepare(1); bridge.apply();
  expect(box.material.opacity).toBe(1); expect(box.material.transparent).toBe(false);
  bridge.dispose(); expect(box.material).toBe(original);
});
it('highlights objects and cleans up listeners, helpers and live previews', () => {
  const { scene, bridge, wake } = fixture();
  bridge.api.highlight('box'); bridge.prepare(0); bridge.apply();
  expect(scene.children.find(child => child instanceof THREE.Box3Helper)?.visible).toBe(true);
  sceneAnimation.setProgress('upload', .5); expect(wake).toHaveBeenCalled();
  bridge.dispose(); wake.mockClear();
  sceneAnimation.emit('done'); sceneAnimation.setProgress('upload', .9);
  expect(wake).not.toHaveBeenCalled(); expect(scene.children).toHaveLength(1);
});
it('resolves missing anchors safely and maps scroll geometry to animation progress', () => {
  const { box, bridge } = fixture();
  const anchor = document.createElement('section'); anchor.id = 'product'; document.body.append(anchor);
  vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue({ top: (window.innerHeight - 100) / 2, height: 100 } as DOMRect);
  bridge.api.configure({ ...emptyProject(), clips: [{ id: 'c', name: 'Move', duration: 1000, easing: 'linear', frames: [{ at: 0, values: { x: 0 } }, { at: 1, values: { x: 10 } }] }], anchors: [{ id: 'a', name: 'Product', selector: '#product' }], bindings: [{ id: 'b', clipId: 'c', targetId: 'box', driver: 'scroll', source: 'a', start: 0, end: 1, enabled: true }] });
  bridge.prepare(0); bridge.apply(); expect(box.position.x).toBe(10);
  anchor.remove(); bridge.prepare(1); bridge.apply(); expect(box.position.x).toBe(5);
  bridge.dispose();
});
it('keeps material overrides compatible with later procedural material updates', () => {
  const { box, bridge } = fixture(), source = box.material;
  bridge.api.configure({ ...emptyProject(), objects: { box: { opacity: .4 } } });
  bridge.prepare(0); bridge.apply(); expect(box.material.opacity).toBe(.4);
  bridge.prepare(1); source.color.setHex(0xff0000); source.roughness = .9;
  bridge.apply(); expect(box.material.color.getHex()).toBe(0xff0000); expect(box.material.roughness).toBe(.9);
  bridge.api.configure(emptyProject()); bridge.prepare(2); bridge.apply();
  expect(box.material).toBe(source); expect(box.material.color.getHex()).toBe(0xff0000);
  bridge.dispose();
});
it('drives particle simulation settings from external progress and resets them', () => {
  const scene = new THREE.Scene(), mesh = new THREE.Group(); scene.add(mesh);
  const settings = { speed: 1, density: 100, particleSize: 1 };
  const bridge = createSceneBridge(scene, [{ id: 'particles', name: 'Particles', object: mesh }], vi.fn(), settings);
  bridge.api.configure({ ...emptyProject(), objects: { particles: { density: 50, particleSize: 2 } }, clips: [{ id: 'c', name: 'Fall', duration: 1000, easing: 'linear', frames: [{ at: 0, values: { speed: 0 } }, { at: 1, values: { speed: 4 } }] }], bindings: [{ id: 'b', clipId: 'c', targetId: 'particles', driver: 'progress', source: 'upload', start: 0, end: 1, enabled: true }] });
  bridge.api.setProgress('upload', .5); bridge.prepare(0);
  expect(settings).toEqual({ speed: 2, density: 50, particleSize: 2 });
  bridge.api.configure(emptyProject()); bridge.prepare(1);
  expect(settings).toEqual({ speed: 1, density: 100, particleSize: 1 });
  bridge.dispose();
});
it('draws an orbit guide in the target parent space, hides it after preview and disposes it', async () => {
  const { defaultOrbit } = await import('./motion');
  const { scene, box, bridge } = fixture();
  const path = defaultOrbit();
  bridge.api.configure({ ...emptyProject(), clips: [{ id: 'orbit', name: 'Orbit', duration: 1000, easing: 'linear', path, frames: [{ at: 0, values: {} }, { at: 1, values: {} }] }] });
  bridge.api.preview('orbit', 'box', .25); bridge.prepare(0); bridge.apply();
  const guide = scene.getObjectByName('animation-path-preview') as THREE.Line;
  expect(guide.visible).toBe(true);
  const positions = guide.geometry.getAttribute('position');
  expect(positions.getX(0)).toBeCloseTo(7); // Initial procedural X=5 + radius=2.
  expect(positions.getY(0)).toBeCloseTo(0);
  expect(box.position.x).toBeCloseTo(5); expect(box.position.y).toBeCloseTo(2);
  bridge.prepare(1); bridge.apply(); expect(positions.getX(0)).toBeCloseTo(7);
  bridge.api.clearPreview(); expect(guide.visible).toBe(false);
  const dispose = vi.spyOn(guide.geometry, 'dispose'); bridge.dispose();
  expect(dispose).toHaveBeenCalledOnce(); expect(scene.children).toHaveLength(1);
});
it('scrubs a two-element range, pins the selected scene root and restores visibility even after render errors', () => {
  const { scene, box, bridge } = fixture();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial()); scene.add(floor);
  const start = document.createElement('section'), end = document.createElement('footer');
  start.id = 'range-start'; document.body.append(start, end);
  let scroll = 0;
  vi.spyOn(start, 'getBoundingClientRect').mockImplementation(() => ({ top: -scroll, height: window.innerHeight } as DOMRect));
  vi.spyOn(end, 'getBoundingClientRect').mockImplementation(() => ({ top: 2000 + window.innerHeight - scroll, height: 200 } as DOMRect));
  bridge.api.configure({ ...emptyProject(), clips: [{ id: 'c', name: 'Move', duration: 1000, easing: 'linear', frames: [{ at: 0, values: { x: 0 } }, { at: 1, values: { x: 10 } }] }], anchors: [{ id: 'a', name: 'Range', selector: '#range-start', endSelector: 'footer', pin: true }], bindings: [{ id: 'b', clipId: 'c', targetId: 'box', driver: 'scroll', source: 'a', start: 0, end: 1, enabled: true }] });
  bridge.prepare(0); bridge.apply(); expect(box.position.x).toBe(5); expect(bridge.getPin()?.targets).toEqual([box]);
  scroll = 1000; bridge.prepare(1); bridge.apply(); expect(box.position.x).toBe(10);
  expect(() => bridge.renderPinned(() => { expect(floor.visible).toBe(false); expect(box.visible).toBe(true); throw new Error('render'); })).toThrow('render');
  expect(floor.visible).toBe(true);
  scroll = 2000; bridge.prepare(2); bridge.apply(); expect(box.position.x).toBe(15);
  scroll = 2200; bridge.prepare(3); expect(bridge.getPin()).toBeNull();
  scroll = 500; bridge.prepare(4); bridge.apply(); expect(box.position.x).toBe(7.5);
  bridge.api.setEnabled(false);
  expect(bridge.getPin()).toBeNull(); expect(box.position.x).toBe(5);
  bridge.prepare(5); bridge.apply();
  bridge.renderPinned(() => { expect(floor.visible).toBe(true); expect(box.visible).toBe(true); });
  expect(bridge.getPin()).toBeNull(); expect(box.position.x).toBe(5);
  start.remove(); end.remove(); bridge.dispose(); floor.geometry.dispose(); floor.material.dispose();
});
