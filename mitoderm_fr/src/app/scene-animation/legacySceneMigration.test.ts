import { beforeEach, expect, it } from 'vitest';
import { collectLegacyDrafts, migrateLegacyDrafts, clearMigratedDrafts } from './legacySceneMigration';
import { readSceneDefinition } from './sceneDocument';

beforeEach(() => localStorage.clear());
it('collects only this component, including its known previous name, and leaves UI preferences alone', () => {
  const base = 'mitoderm:scene:component_f7463feebfa84cc1cf919e11b6536203:v1:s1:';
  localStorage.setItem(`${base}:assets`, '[]');
  localStorage.setItem(`${base}:background-transparency`, '50');
  localStorage.setItem('mitoderm:scene:Other:v1:s1::assets', '[]');
  localStorage.setItem('auth-token', 'private');
  expect(collectLegacyDrafts(localStorage, { componentId: 'TestAnimationComponent', version: 'v1', sourceFile: 'scene.json' }, '')).toEqual([{ key: `${base}:assets`, value: '[]' }]);
});
it('preserves saved scene settings and archives old or malformed drafts without resurrecting deleted objects', () => {
  const scene = { version: 2, objects: [{ id: 'asset-saved', name: 'Saved', kind: 'box', settings: { x: 4 } }] };
  const drafts = [{ key: 'scene:assets', value: 'invalid json' }];
  const migrated = migrateLegacyDrafts(scene, drafts, 'scene') as any;
  expect(readSceneDefinition(migrated)).toEqual(readSceneDefinition(scene));
  expect(migrated.legacyDrafts).toEqual(drafts);
  expect((migrateLegacyDrafts(migrated, drafts, 'scene') as any).legacyDrafts).toEqual(drafts);
});
it('does not delete a browser draft modified while its earlier snapshot was being written', () => {
  localStorage.setItem('scene:assets', 'new');
  localStorage.setItem('scene:v2', 'saved');
  clearMigratedDrafts(localStorage, [{ key: 'scene:assets', value: 'old' }, { key: 'scene:v2', value: 'saved' }]);
  expect(localStorage.getItem('scene:assets')).toBe('new');
  expect(localStorage.getItem('scene:v2')).toBeNull();
});
