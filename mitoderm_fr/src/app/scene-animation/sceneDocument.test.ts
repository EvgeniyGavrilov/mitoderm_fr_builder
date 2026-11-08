import { expect, it } from 'vitest';
import { htmlFingerprint, parseComponentScene, readSceneDefinition, sceneGenerationRequest } from './sceneDocument';
import { createRequestContext } from '../agent/RequestContext';

it('keeps a separate HTML reference and reads existing scene data without mutation', () => {
  const revision = { id: 's2', name: 'Second', htmlVersion: 'v1', htmlFingerprint: htmlFingerprint('<h1>Hello</h1>'), objects: [] };
  const document = parseComponentScene({ version: 1, defaultMode: 'html', activeRevision: 's2', revisions: [revision] });
  const request = sceneGenerationRequest('Example', 'v2', { componentId: 'HtmlExample', version: 'v1' });
  expect(request).toMatchObject({ targetFile: 'src/app/components/Example/v2/Component.tsx', reference: { componentId: 'HtmlExample', version: 'v1', sourceFile: 'src/app/components/HtmlExample/v1/Component.tsx' }, preserveReference: true, standaloneComponent: true });
  expect(document.revisions).toEqual([revision]);
  expect(readSceneDefinition(document)).toEqual(revision);
  expect(readSceneDefinition({ version: 2, objects: [] }).objects).toEqual([]);
  expect(() => sceneGenerationRequest('Example', 'v2', { componentId: 'Example', version: 'v1' })).toThrow();
  expect(htmlFingerprint('<h1>Changed</h1>')).not.toBe(revision.htmlFingerprint);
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
