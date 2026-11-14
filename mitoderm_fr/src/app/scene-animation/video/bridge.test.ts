import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createSceneBridge } from '../sceneBridge';
import { applySceneFile, sceneSnapshot } from '../sceneFile';
import { readSceneDefinition } from '../sceneDocument';
import { createVideo, VIDEO_ID } from './model';

afterEach(() => vi.restoreAllMocks());
it('registers one video object, preserves 3D data in JSON and restores objects on deletion', () => {
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const scene = new THREE.Scene(); const cube = new THREE.Mesh(); cube.position.x = 7; scene.add(cube);
  const bridge = createSceneBridge(scene, [{ id: 'cube', name: 'Cube', object: cube }], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  const revision = readSceneDefinition({ version: 2, objects: [], video: createVideo('/video.mp4', 'Test', 10) });
  applySceneFile(bridge.api, revision);
  expect(bridge.api.objects().find(o => o.id === VIDEO_ID)).toMatchObject({ video: true, channels: [] });
  bridge.prepare(0); bridge.apply(); expect(cube.visible).toBe(false); expect(cube.position.x).toBe(7);
  expect(sceneSnapshot(bridge.api, revision).video).toEqual(revision.video);
  bridge.api.removeObject!(VIDEO_ID); bridge.prepare(1); bridge.apply();
  expect(cube.visible).toBe(true); expect(cube.position.x).toBe(7); expect(bridge.api.video!()).toBeNull();
  expect(sceneSnapshot(bridge.api, revision).video).toBeNull(); bridge.dispose();
});
