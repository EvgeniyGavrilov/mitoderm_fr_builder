import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { SceneEditor } from './SceneEditor';
import { createSceneBridge } from './sceneBridge';
vi.mock('../versioning/EditingContext', () => ({ useTextEditingEnabled: () => true }));
vi.mock('../auth/useEditorAuthenticated', () => ({ useEditorAuthenticated: () => true }));
beforeEach(() => localStorage.clear());
afterEach(cleanup);
function drag(source: HTMLElement, target: HTMLElement) {
  const store = new Map<string, string>();
  const dataTransfer = { types: ['application/x-mitoderm-scene-object'], setData: (key: string, value: string) => store.set(key, value), getData: (key: string) => store.get(key) ?? '', effectAllowed: '', dropEffect: '' };
  fireEvent.dragStart(source, { dataTransfer }); fireEvent.dragOver(target, { dataTransfer }); fireEvent.drop(target, { dataTransfer }); fireEvent.dragEnd(source, { dataTransfer });
}
function nativeScene() {
  const scene = new THREE.Scene(), a = new THREE.Mesh(), b = new THREE.Mesh(); scene.add(a, b);
  return { scene, roots: [{ id: 'a', name: 'A', object: a }, { id: 'b', name: 'B', object: b }] };
}
it('creates an inline-named group, persists definitions, and passes stable references to chat', () => {
  const { scene, roots } = nativeScene(), bridge = createSceneBridge(scene, roots, vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  const view = render(<SceneEditor api={bridge.api} storageKey="test-assets" source={{ componentId: 'Example', version: 'v1', sourceFile: 'src/app/components/Example/v1/scene.json' }} />);
  expect(screen.queryByLabelText('Версия редактора сцены')).not.toBeInTheDocument();
  
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  expect(screen.getByRole('region', { name: 'Редактор анимаций 3D v2' })).toContainElement(screen.getByLabelText('Версия редактора сцены'));
  expect(screen.queryByLabelText('Тип объекта')).not.toBeInTheDocument();
  expect(screen.queryByText('Добавить 3D-объект')).not.toBeInTheDocument();
  expect(screen.queryByText('Создать группу')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Группа объекта')).not.toBeInTheDocument();
  drag(screen.getByRole('button', { name: 'A', exact: true }), screen.getByRole('button', { name: 'Скрыть B' }));
  expect(screen.getByLabelText('Название группы')).toHaveFocus();
  fireEvent.change(screen.getByLabelText('Название группы'), { target: { value: 'Product' } });
  fireEvent.keyDown(screen.getByLabelText('Название группы'), { key: 'Enter' });
  const id = bridge.api.addedObjects!()[0].id;
  expect(screen.getByRole('button', { name: 'Product' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('tab', { name: 'Объект' }));
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Исходная позиция X' }), { target: { value: '3' } });
  expect(scene.getObjectByName('Product')?.position.x).toBe(3);
  expect(JSON.parse(localStorage.getItem('test-assets:scene-structure')!).objects[0]).toMatchObject({ id, settings: { x: 3 } });
  const listener = vi.fn(); window.addEventListener('mitoderm-agent-open', listener);
  try {
    fireEvent.click(screen.getByRole('button', { name: 'Обсудить с агентом: Product' }));
    expect(listener.mock.calls[0][0].detail.sceneObject).toMatchObject({ objectId: id, componentId: 'Example', version: 'v1', definition: { id, kind: 'group' }, settings: { x: 3 } });
  } finally { window.removeEventListener('mitoderm-agent-open', listener); }
  view.unmount(); bridge.dispose();
  const restored = nativeScene();
  const next = createSceneBridge(restored.scene, restored.roots, vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  const second = render(<SceneEditor api={next.api} storageKey="test-assets" />);
  expect(next.api.addedObjects!()[0]).toMatchObject({ id, settings: { x: 3 } });
  second.unmount(); next.dispose();
});
it('deletes an added object directly from the tree and persists its removal', () => {
  const scene = new THREE.Scene(), bridge = createSceneBridge(scene, [], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  bridge.api.addObject!({ id: 'asset-product', name: 'Product', kind: 'box', settings: {} });
  const view = render(<SceneEditor api={bridge.api} storageKey="remove-test" />);
  
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Смотреть только: Product' }));
  fireEvent.click(screen.getByRole('button', { name: 'Удалить объект: Product' }));
  expect(screen.queryByRole('button', { name: 'Product' })).not.toBeInTheDocument();
  expect(scene.getObjectByName('Product')).toBeUndefined();
  expect(JSON.parse(localStorage.getItem('remove-test:scene-structure')!).objects).toEqual([]);
  view.unmount(); bridge.dispose();
});
it.each(['1', '2'])('groups existing objects from the tree and restores the structure in editor v%s', version => {
  localStorage.setItem('groups:editor-version', version);
  const setup = () => {
    const scene = new THREE.Scene(), object = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), peer = new THREE.Mesh(); scene.add(object, peer); object.position.x = 4;
    const bridge = createSceneBridge(scene, [{ id: 'product', name: 'Product', object }, { id: 'peer', name: 'Peer', object: peer }], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
    return { bridge, object };
  };
  const first = setup();
  const view = render(<SceneEditor api={first.bridge.api} storageKey="groups" />);
  
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  const icon = screen.getByRole('button', { name: 'Скрыть Product' }).textContent;
  drag(screen.getByRole('button', { name: 'Product', exact: true }), screen.getByRole('button', { name: 'Скрыть Peer' }));
  fireEvent.change(screen.getByLabelText('Название группы'), { target: { value: 'Product group' } });
  fireEvent.blur(screen.getByLabelText('Название группы'));
  expect(screen.getByRole('button', { name: 'Скрыть Product' }).textContent).toBe(icon);
  expect(screen.getByRole('button', { name: 'Скрыть Product group' }).querySelector('svg')).toBeTruthy();
  const groupId = first.bridge.api.objects().find(item => item.name === 'Product group')!.id;
  expect(first.bridge.api.objects().find(item => item.id === 'product')).toMatchObject({ parentId: groupId, depth: 1 });
  expect(first.object.getWorldPosition(new THREE.Vector3()).x).toBe(4);
  view.unmount(); first.bridge.dispose();
  const next = setup(); const reopened = render(<SceneEditor api={next.bridge.api} storageKey="groups" />);
  expect(next.bridge.api.objects().find(item => item.id === 'product')).toMatchObject({ parentId: groupId, depth: 1 });
  
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  drag(screen.getByRole('button', { name: 'Product', exact: true }), screen.getByRole('button', { name: 'Peer', exact: true }));
  expect(next.bridge.api.objects().find(item => item.id === 'product')).toMatchObject({ parentId: 'peer', depth: 2 });
  expect(next.bridge.api.addedObjects!()).toHaveLength(1);
  drag(screen.getByRole('button', { name: 'Product', exact: true }), screen.getByText('Корень сцены'));
  fireEvent.doubleClick(screen.getByRole('button', { name: 'Product group', exact: true }));
  fireEvent.change(screen.getByLabelText('Название группы'), { target: { value: 'Cancelled' } });
  fireEvent.keyDown(screen.getByLabelText('Название группы'), { key: 'Escape' });
  expect(screen.getByRole('button', { name: 'Product group', exact: true })).toBeInTheDocument();
  expect(next.bridge.api.objects().find(item => item.id === 'product')).toMatchObject({ parentId: null });
  expect(next.object.getWorldPosition(new THREE.Vector3()).x).toBe(4);
  reopened.unmount(); next.bridge.dispose();
});
it('shows legacy settings only inside the selected object tab', () => {
  const bridge = createSceneBridge(new THREE.Scene(), [{ id: 'welcome', name: 'WELCOME', object: new THREE.Group() }, { id: 'light', name: 'Light', object: new THREE.PointLight() }], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  const view = render(<section aria-label="Scene host"><SceneEditor api={bridge.api} renderObjectSettings={id => <label>{id} settings<input aria-label={`${id} setting`} /></label>} /></section>);
  expect(screen.queryByLabelText('welcome setting')).not.toBeInTheDocument();
  
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  fireEvent.click(screen.getByRole('tab', { name: 'Объект' }));
  expect(screen.getByLabelText('welcome setting')).toBeInTheDocument();
  expect(within(screen.getByRole('region', { name: 'Scene host' })).queryByLabelText('welcome setting')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Light' }));
  expect(screen.queryByLabelText('welcome setting')).not.toBeInTheDocument();
  expect(screen.getByLabelText('light setting')).toBeInTheDocument();
  view.unmount(); bridge.dispose();
});
