import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createSceneBridge } from './sceneBridge';
import { emptyProject } from './model';

it('keeps the shader version stable while animating opacity within the transparent mode', () => {
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); scene.add(mesh);
  const bridge = createSceneBridge(scene, [{ id: 'mesh', name: 'Mesh', object: mesh }], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  const project = { ...emptyProject(), objects: { mesh: { opacity: .5 } } };
  bridge.api.configure(project); bridge.prepare(0); bridge.apply();
  const edited = mesh.material, version = edited.version;
  for (let frame = 1; frame <= 120; frame++) { project.objects.mesh.opacity = .2 + frame / 240; bridge.prepare(frame); bridge.apply(); }
  expect(mesh.material).toBe(edited); expect(edited.version).toBe(version);
  expect(mesh.material.opacity).toBeCloseTo(.7);
  bridge.api.configure({ ...emptyProject(), objects: { mesh: { opacity: 1 } } }); bridge.prepare(121); bridge.apply();
  expect(mesh.material.transparent).toBe(false); expect(mesh.material.version).toBeGreaterThan(version);
  bridge.dispose(); mesh.geometry.dispose(); mesh.material.dispose();
});

it('releases animation material clones when procedural children are rebuilt', () => {
  const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
  const bridge = createSceneBridge(scene, [{ id: 'word', name: 'Word', object: group }], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  bridge.api.configure({ ...emptyProject(), objects: { 'word/letter': { opacity: .5 } } });
  for (let iteration = 0; iteration < 20; iteration++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); mesh.userData.sceneObjectId = 'letter'; group.add(mesh);
    bridge.prepare(iteration * 2); bridge.apply(); const release = vi.spyOn(mesh.material, 'dispose');
    bridge.restoreBase(); mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose();
    bridge.prepare(iteration * 2 + 1); bridge.apply();
    expect(release).toHaveBeenCalledOnce();
  }
  bridge.dispose();
});

it('orders a wide scene correctly during repeated playback evaluations', () => {
  const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
  for (let i = 0; i < 1000; i++) group.add(new THREE.Object3D());
  const bridge = createSceneBridge(scene, [{ id: 'root', name: 'Root', object: group }], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  bridge.api.setPlayback!({ evaluate: () => ({ values: { root: { x: 1 } } }), reset() {}, emit() {}, setProgress() {}, isRunning: () => false });
  const start = performance.now();
  for (let frame = 0; frame < 60; frame++) { bridge.prepare(frame); bridge.apply(); }
  console.info(`Wide scene: 60 frames, 1001 objects: ${(performance.now() - start).toFixed(1)} ms`);
  expect(bridge.api.objects()).toHaveLength(1001); expect(group.position.x).toBe(1);
  bridge.dispose();
});

it('ignores scrolling inside editor panels but observes nested page scrollports and cleans up', () => {
  const scene = new THREE.Scene(), wake = vi.fn();
  const bridge = createSceneBridge(scene, [], wake, { speed: 1, density: 100, particleSize: 1 });
  bridge.api.setPlayback!({ evaluate: () => ({ values: {} }), reset() {}, emit() {}, setProgress() {}, isRunning: () => false }); wake.mockClear();
  const editor = document.createElement('div'), panel = document.createElement('div'), pageScrollport = document.createElement('div');
  editor.className = 'scene-editor'; editor.append(panel); document.body.append(editor, pageScrollport);
  panel.dispatchEvent(new Event('scroll')); expect(wake).not.toHaveBeenCalled();
  pageScrollport.dispatchEvent(new Event('scroll')); expect(wake).toHaveBeenCalledOnce();
  window.dispatchEvent(new Event('scroll')); expect(wake).toHaveBeenCalledTimes(2);
  bridge.dispose(); wake.mockClear();
  pageScrollport.dispatchEvent(new Event('scroll')); window.dispatchEvent(new Event('scroll'));
  expect(wake).not.toHaveBeenCalled(); editor.remove(); pageScrollport.remove();
});

it('does not wake static, disabled or external-progress scenes on page scroll', () => {
  const wake = vi.fn(), bridge = createSceneBridge(new THREE.Scene(), [], wake, { speed: 1, density: 100, particleSize: 1 });
  window.dispatchEvent(new Event('scroll')); expect(wake).not.toHaveBeenCalled();
  let scrollDriven = false;
  bridge.api.setPlayback!({ evaluate: () => ({ values: {} }), reset() {}, emit() {}, setProgress() {}, isRunning: () => false, usesScroll: () => scrollDriven }); wake.mockClear();
  window.dispatchEvent(new Event('scroll')); expect(wake).not.toHaveBeenCalled();
  scrollDriven = true; window.dispatchEvent(new Event('scroll')); expect(wake).toHaveBeenCalledOnce();
  bridge.api.setEnabled(false); wake.mockClear(); window.dispatchEvent(new Event('scroll')); expect(wake).not.toHaveBeenCalled();
  bridge.dispose();
});
