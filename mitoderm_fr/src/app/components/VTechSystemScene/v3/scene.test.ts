import { expect, it } from 'vitest';
import scene from './scene.json';
import { parseComponentScene } from '../../../scene-animation/sceneDocument';

it('preserves the existing scene data during explicit canvas integration', () => {
  const document = parseComponentScene(scene);
  expect(document.defaultMode).toBe('3d');
  expect(document.activeRevision).toBe('s1');
  expect(document.revisions).toEqual(scene.revisions);
});

it('enables time smoothing without the scroll limiter that bypasses it', () => {
  const document = parseComponentScene(scene);
  const video = document.revisions.find(revision => revision.id === document.activeRevision)?.video;
  expect(video).toBeDefined();
  expect(video?.limitScrollToVideo).toBe(false);
  expect(video?.smoothingMs).toBe(350);
  expect(video?.anchors).toHaveLength(7);
});

it('keeps the content window aligned with the page while retaining video smoothing', () => {
  const document = parseComponentScene(scene);
  const video = document.revisions.find(revision => revision.id === document.activeRevision)?.video;
  expect(video?.contentSmoothingMs).toBe(0);
  expect(video?.smoothingMs).toBe(350);
  expect(video?.contentMode).toBe('switch');
  expect(video?.independentContentScroll).toBe(true);
});
