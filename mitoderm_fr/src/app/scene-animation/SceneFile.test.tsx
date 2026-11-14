import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { SceneEditor } from './SceneEditor';
import { createSceneBridge } from './sceneBridge';
import { applySceneFile, mergeSceneFile } from './sceneFile';
import { readSceneDefinition } from './sceneDocument';
import { initialTimeline, newTrack, zoomSpin } from './v2/model';
vi.mock('../versioning/EditingContext', () => ({ useTextEditingEnabled: () => true }));
vi.mock('../auth/useEditorAuthenticated', () => ({ useEditorAuthenticated: () => true }));
const source = { componentId: 'Example', version: 'v1', sourceFile: 'src/app/components/Example/v1/scene.json' };
const document = { version: 2, objects: [{ id: 'asset-product', name: 'Product', kind: 'box', settings: { x: 2 } }], timeline: initialTimeline() };
function setup(doc: unknown) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(); camera.position.z = 8; scene.add(camera);
  const bridge = createSceneBridge(scene, [{ id: 'camera', name: 'Камера', object: camera }], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  applySceneFile(bridge.api, readSceneDefinition(doc)); return bridge;
}
function open() { fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ })); }
beforeEach(() => localStorage.clear()); afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('saves the complete component scene and reloads after rename with empty browser storage', async () => {
  let stored: any;
  const fetch = vi.fn(async (_url, init) => { const request = JSON.parse(init.body); stored = request.document; expect(request.expected).toEqual(document); return new Response(JSON.stringify({ document: stored })); }); vi.stubGlobal('fetch', fetch);
  const bridge = setup(document), view = render(<SceneEditor document={document} source={source} api={bridge.api} storageKey="file" />); open();
  expect(screen.getByRole('button', { name: 'Product', exact: true })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Product', exact: true })); fireEvent.click(screen.getByRole('tab', { name: 'Объект' }));
  fireEvent.change(screen.getByLabelText('Исходная позиция X'), { target: { value: '4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Скрыть Product' }));
  fireEvent.click(screen.getByRole('button', { name: 'Камера', exact: true }));
  fireEvent.change(screen.getByLabelText('Камера X'), { target: { value: '3' } }); fireEvent.blur(screen.getByLabelText('Камера X'));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить сцену', exact: true }));
  await screen.findByText('Сцена сохранена в scene.json компонента.');
  expect(fetch).toHaveBeenCalledWith('/ui-builder/components/scene', expect.anything());
  expect(stored.objects[0].settings.x).toBe(4); expect(stored.cameraViews.camera.position[0]).toBe(3); expect(stored.hiddenObjects).toEqual(['asset-product']); expect(stored.timeline).toEqual(document.timeline);
  expect(localStorage.getItem('file:camera-views')).toBeNull(); expect(localStorage.getItem('file:v2')).toBeNull();
  view.unmount(); bridge.dispose(); localStorage.clear();
  const restored = setup(stored), next = render(<SceneEditor document={stored} source={{ ...source, componentId: 'Renamed' }} api={restored.api} storageKey="renamed" />); open();
  expect(restored.api.addedObjects!()[0].settings.x).toBe(4); expect(screen.getByRole('button', { name: 'Показать Product' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Камера', exact: true })); expect(screen.getByLabelText('Камера X')).toHaveValue(3);
  next.unmount(); restored.dispose();
});
it('reports write conflicts and does not claim browser persistence as a successful save', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('changed', { status: 409 })));
  const bridge = setup(document), mount = render(<SceneEditor document={document} source={source} api={bridge.api} />); open();
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить сцену', exact: true }));
  await screen.findByText(/Файл изменился/); expect(screen.queryByText('Сцена сохранена в scene.json компонента.')).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Экспорт сцены JSON' })).toBeEnabled();
  mount.unmount(); bridge.dispose();
});
it('automatically transfers owned browser data to the component file before removing it', async () => {
  const old = 'mitoderm:scene:Example:v1:s1:';
  const key = `${old}:scene-structure`;
  const value = JSON.stringify({ version: 1, objects: document.objects, hierarchy: { version: 1, placements: [] } });
  localStorage.setItem(key, value);
  let stored: any;
  vi.stubGlobal('fetch', vi.fn(async (_url, init) => {
    expect(localStorage.getItem(key)).toBe(value);
    stored = JSON.parse(init.body).document;
    return new Response(JSON.stringify({ document: stored }));
  }));
  const empty = { version: 2, objects: [] }, bridge = setup(empty), mount = render(<SceneEditor document={empty} source={source} api={bridge.api} storageKey={old} />);
  await waitFor(() => expect(bridge.api.addedObjects!()).toHaveLength(1));
  expect(stored.objects).toHaveLength(1); expect(stored.legacyDrafts).toEqual([{ key, value }]);
  expect(localStorage.getItem(key)).toBeNull();
  open(); expect(screen.queryByText('Перенести в эту сцену')).not.toBeInTheDocument();
  mount.unmount(); bridge.dispose();
});
it('retains browser recovery data if the component file cannot be written', async () => {
  const key = 'file:assets', value = JSON.stringify(document.objects);
  localStorage.setItem(key, value);
  vi.stubGlobal('fetch', vi.fn(async () => new Response('conflict', { status: 409 })));
  const bridge = setup(document), mount = render(<SceneEditor document={document} source={source} api={bridge.api} storageKey="file" />); open();
  await screen.findByText(/Копия в браузере сохранена/);
  expect(localStorage.getItem(key)).toBe(value);
  mount.unmount(); bridge.dispose();
});
it('places scene actions and playback in the footer, leaving the sidebar to objects', () => {
  const bridge = setup(document), mount = render(<SceneEditor document={document} source={source} api={bridge.api} />); open();
  const footer = screen.getByRole('contentinfo', { name: 'Действия со сценой' });
  for (const name of ['Сохранить сцену', 'Экспорт сцены JSON', 'Импорт сцены JSON']) expect(within(footer).getByRole('button', { name, exact: true })).toBeInTheDocument();
  expect(within(footer).getByRole('checkbox', { name: 'Воспроизводить сцену на странице' })).toBeInTheDocument();
  const sidebar = screen.getByRole('complementary');
  expect(within(sidebar as HTMLElement).queryByText('Сохранить сцену')).toBeNull();
  expect(screen.getByRole('checkbox', { name: /Оси объекта/ }).closest('label')).toHaveClass('scene-editor__axes-control');
  mount.unmount(); bridge.dispose();
});
it('preserves archived revisions when saving the active legacy scene', () => {
  const old = { version: 1, defaultMode: '3d', activeRevision: 's2', revisions: ['s1', 's2'].map(id => ({ id, name: id, htmlVersion: 'v1', htmlFingerprint: '', objects: [] })) };
  const next = mergeSceneFile(old, { ...readSceneDefinition(old), objects: readSceneDefinition(document).objects }) as typeof old;
  expect(next.revisions[0]).toEqual(old.revisions[0]); expect(next.revisions[1].objects).toHaveLength(1);
});

it('persists preset edits without duplicates and persists deletion of every assigned step', async () => {
  const timeline = initialTimeline(), step = timeline.anchors[0].id;
  timeline.presets = [structuredClone(zoomSpin)];
  timeline.tracks = ['camera', 'asset-product'].map(target => ({ ...newTrack(target), steps: { [step]: structuredClone(zoomSpin) } }));
  const doc = { ...document, timeline }; let stored: any;
  const fetch = vi.fn(async (_url, init) => { stored = JSON.parse(init.body).document; return new Response(JSON.stringify({ document: stored })); }); vi.stubGlobal('fetch', fetch);
  const bridge = setup(doc), mount = render(<SceneEditor document={doc} source={source} api={bridge.api} />); open();
  fireEvent.click(screen.getByRole('tab', { name: 'Пресеты' }));
  fireEvent.click(screen.getByText(zoomSpin.name, { selector: 'summary' }));
  fireEvent.click(screen.getByRole('button', { name: 'Редактировать', exact: true }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Название анимации' }), { target: { value: 'Изменённый' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить пресет' }));
  await screen.findByText('Анимация сохранена в scene.json.');
  expect(stored.timeline.presets).toHaveLength(1);
  expect(stored.timeline.tracks.every((track: any) => track.steps[step].id === zoomSpin.id && track.steps[step].name === 'Изменённый')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Удалить из библиотеки' }));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить сцену', exact: true }));
  await screen.findByText('Сцена сохранена в scene.json компонента.');
  expect(stored.timeline.presets).toEqual([]); expect(stored.timeline.tracks.every((track: any) => Object.keys(track.steps).length === 0)).toBe(true);
  mount.unmount(); bridge.dispose();
});
