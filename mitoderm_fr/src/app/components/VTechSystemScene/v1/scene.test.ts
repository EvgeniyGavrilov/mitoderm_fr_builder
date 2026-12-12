import { expect, it } from 'vitest';
import scene from './scene.json';
import { parseComponentScene } from '../../../scene-animation/sceneDocument';

it('preserves the existing scene data during explicit canvas integration', () => {
  const document = parseComponentScene(scene);
  expect(document.defaultMode).toBe('3d');
  expect(document.activeRevision).toBe('s1');
  expect(document.revisions).toEqual(scene.revisions);
});
