import { expect, it } from 'vitest';
import scene from './scene.json';
import { parseComponentScene } from '../../../scene-animation/sceneDocument';

it('preserves the existing scene data during explicit canvas integration', () => {
  const document = parseComponentScene(scene);
  expect(document.defaultMode).toBe('3d');
  expect(document.activeRevision).toBe('s1');
  expect(document.revisions).toEqual([{
    id: 's1',
    name: 'Пустая 3D-сцена',
    htmlVersion: 'v1',
    htmlFingerprint: expect.any(String),
    objects: [],
  }]);
});
