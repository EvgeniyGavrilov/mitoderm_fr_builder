import { expect, it } from 'vitest';
import { parseComponentScene, readSceneDefinition, sceneGenerationRequest } from './sceneDocument';
import { createRequestContext } from '../agent/RequestContext';

it('uses the selected component and reads legacy scenes without HTML state', () => {
  const revision = { id: 's2', name: 'Second', objects: [] };
  const legacy = { version: 1, defaultMode: 'html', activeRevision: 's2', revisions: [{ ...revision, htmlVersion: 'v1', htmlFingerprint: 'old' }] };
  const document = parseComponentScene(legacy);
  expect(sceneGenerationRequest('Example', 'v2')).toEqual({ targetFile: 'src/app/components/Example/v2/Component.tsx', sceneFile: 'src/app/components/Example/v2/scene.json', standard: 'src/app/scene-animation/OBJECT_STANDARD.md' });
  expect(readSceneDefinition(document)).toEqual(revision);
  expect(document).not.toHaveProperty('defaultMode');
  expect(readSceneDefinition({ version: 2, objects: [] })).not.toHaveProperty('htmlVersion');
  expect(() => sceneGenerationRequest('../Example', 'v2')).toThrow();
  expect(() => parseComponentScene({ ...document, activeRevision: 's3' })).toThrow();
  expect(() => parseComponentScene({ ...document, revisions: [revision, revision] })).toThrow();
});
it('retains object and generation references in the actual agent request context', () => {
  const sceneObject = { componentId: 'Example', version: 'v2', sourceFile: 'src/app/components/Example/v2/scene.json', sceneId: 'Example/v2/s1', objectId: 'asset-label', name: 'Label', channels: ['x' as const] };
  const sceneGeneration = sceneGenerationRequest('Example', 'v2');
  expect(createRequestContext({ componentId: 'Example', version: 'v2', sceneObject, sceneGeneration })).toMatchObject({ sceneObject, sceneGeneration });
});
it('validates portable camera, timeline and object settings', () => {
  const base = { version: 2, objects: [] };
  expect(() => readSceneDefinition({ ...base, cameraViews: { camera: { position: [0, 0, 0], target: [0, 0, 0], fov: 45, near: .1, far: 100 } } })).toThrow();
  expect(() => readSceneDefinition({ ...base, timeline: { version: 2 } })).toThrow();
  expect(() => readSceneDefinition({ ...base, objectSettings: { welcome: { fontSize: { invalid: true } } } })).toThrow();
});
