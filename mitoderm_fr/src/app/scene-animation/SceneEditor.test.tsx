import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SceneEditor } from './v1/SceneEditor';
import { emptyProject } from './model';
import type { SceneEditorAPI } from './sceneBridge';
import { useTextEditingEnabled } from '@app/versioning/EditingContext';
import { useEditorAuthenticated } from '@app/auth/useEditorAuthenticated';
import { readFileSync } from 'node:fs';
vi.mock('@app/versioning/EditingContext', () => ({ useTextEditingEnabled: vi.fn(() => true) }));
vi.mock('@app/auth/useEditorAuthenticated', () => ({ useEditorAuthenticated: vi.fn(() => true) }));
const api = (): SceneEditorAPI => ({ setEnabled: vi.fn(), objects: () => [{ id: 'envelope', name: 'Конверт', depth: 0, channels: ['x', 'y', 'ry', 'opacity'] }, { id: 'particles', name: 'Частицы', depth: 0, channels: ['x', 'speed', 'density'] }], configure: vi.fn(), highlight: vi.fn(), preview: vi.fn(), clearPreview: vi.fn(), emit: vi.fn(), setProgress: vi.fn() });
beforeEach(() => { localStorage.clear(); vi.mocked(useTextEditingEnabled).mockReturnValue(true); vi.mocked(useEditorAuthenticated).mockReturnValue(true); });
afterEach(cleanup);
it.each([false, true])('keeps the editor outside the scene layout regardless of stylesheet order (shared last: %s)', sharedLast => {
  const paths = ['src/app/scene-animation/SceneEditor.css', 'src/styles/editing.css'];
  if (!sharedLast) paths.reverse();
  const styles = paths.map(path => {
    const style = document.createElement('style'); style.textContent = readFileSync(path, 'utf8');
    document.head.append(style); return style;
  });
  try {
    const view = render(<section data-testid="scene"><SceneEditor api={api()} /><div data-testid="stage" /></section>);
    const editor = screen.getByRole('button', { name: /Редактор 3D/ }).closest('.scene-editor')!;
    expect(getComputedStyle(editor).position).toBe('fixed');
    expect(editor.parentElement).toBe(document.body);
    expect(screen.getByTestId('scene').children).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
    expect(screen.getByTestId('scene').children).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'Редактор анимаций 3D' }).closest('[data-testid="scene"]')).toBeNull();
    view.unmount(); expect(editor).not.toBeInTheDocument();
  } finally { styles.forEach(style => style.remove()); }
});
it('opens directly without an enable checkbox and never disables page playback', () => {
  const saved = { ...emptyProject(), objects: { card: { y: -3 } } };
  localStorage.setItem('test-scene', JSON.stringify(saved));
  const bridge = api(), view = render(<SceneEditor api={bridge} storageKey="test-scene" />);
  expect(screen.queryByRole('checkbox', { name: /Включить редактор/ })).not.toBeInTheDocument();
  const button = screen.getByRole('button', { name: /Редактор 3D/ }); expect(button).toBeEnabled();
  expect(bridge.configure).not.toHaveBeenCalled(); expect(bridge.setEnabled).not.toHaveBeenCalled();
  fireEvent.click(button); expect(screen.getByRole('region', { name: 'Редактор анимаций 3D' })).toBeInTheDocument();
  fireEvent.click(button); expect(screen.queryByRole('region', { name: 'Редактор анимаций 3D' })).not.toBeInTheDocument();
  expect(bridge.setEnabled).not.toHaveBeenCalledWith(false);
  expect(JSON.parse(localStorage.getItem('test-scene')!)).toEqual(saved); view.unmount();
});

function open(bridge = api()) { const view = render(<SceneEditor api={bridge} storageKey="test-scene" />); fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ })); return { ...view, bridge }; }
it.each(['public', 'signed-out'])('hides the editor in %s mode', mode => {
  if (mode === 'public') vi.mocked(useTextEditingEnabled).mockReturnValue(false); else vi.mocked(useEditorAuthenticated).mockReturnValue(false);
  render(<SceneEditor api={api()} />); expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
it('restores saved object settings without applying them until explicitly enabled', () => {
  const { bridge, unmount } = open();
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Конверт' })); expect(bridge.highlight).toHaveBeenLastCalledWith('envelope');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Изменять: Позиция X' }));
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Позиция X' }), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: /^Сохранить/ }));
  expect(JSON.parse(localStorage.getItem('test-scene')!).objects.envelope.x).toBe(3);
  unmount(); const next = open(); expect(screen.getByRole('spinbutton', { name: 'Позиция X' })).toHaveValue(3);
  expect(next.bridge.configure).toHaveBeenLastCalledWith(expect.objectContaining({ objects: {} }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Применять настройки объектов' }));
  expect(next.bridge.configure).toHaveBeenLastCalledWith(expect.objectContaining({ objects: { envelope: { x: 3 } } }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Применять настройки объектов' }));
  expect(next.bridge.configure).toHaveBeenLastCalledWith(expect.objectContaining({ objects: {} }));
  expect(JSON.parse(localStorage.getItem('test-scene')!).objects.envelope.x).toBe(3);
  fireEvent.click(screen.getByRole('button', { name: 'Создать анимацию объекта' }));
  expect(next.bridge.configure).toHaveBeenLastCalledWith(expect.objectContaining({ clips: [expect.objectContaining({ frames: [expect.objectContaining({ at: 0, values: { x: 0, y: 0, z: 0 } }), expect.anything()] })] }));
});
it('keeps the authored scene and bindings when opening, highlighting and closing saved object settings', () => {
  const initial = { ...emptyProject(), objects: { envelope: { y: 1 } } };
  const saved = { ...initial, objects: { envelope: { x: 8 }, camera: { y: 5 }, card: { y: -3 } } };
  localStorage.setItem('test-scene', JSON.stringify(saved));
  const bridge = api();
  render(<SceneEditor api={bridge} storageKey="test-scene" initialProject={initial} />);
  expect(bridge.configure).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Конверт' }));
  fireEvent.click(screen.getByRole('button', { name: 'Закрыть редактор' }));
  expect(bridge.configure).toHaveBeenLastCalledWith(initial);
  expect(JSON.parse(localStorage.getItem('test-scene')!)).toEqual(saved);
});
it('creates reusable keyframes, previews another target, and tests event bindings', () => {
  const { bridge } = open();
  fireEvent.click(screen.getByRole('button', { name: 'Создать анимацию объекта' }));
  fireEvent.change(screen.getByRole('slider', { name: 'Прогресс предпросмотра' }), { target: { value: '.5' } });
  fireEvent.click(screen.getByRole('button', { name: '＋ Кадр на 50%' }));
  expect(screen.getByRole('button', { name: '50%' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Частицы' }));
  expect(bridge.preview).toHaveBeenLastCalledWith(expect.any(String), 'particles', .5);
  fireEvent.click(screen.getByRole('button', { name: 'Привязать к Частицы' }));
  fireEvent.click(screen.getByRole('button', { name: 'Запустить событие' }));
  expect(bridge.emit).toHaveBeenCalledWith('invitation:open');
  expect(bridge.clearPreview).toHaveBeenCalled();
});
it('stops preview playback when the scene emits a real interaction and unsubscribes on unmount', () => {
  const bridge = api(), unsubscribe = vi.fn();
  let notify: (name: string) => void = () => {};
  bridge.onEvent = listener => { notify = listener; return unsubscribe; };
  const view = open(bridge);
  fireEvent.click(screen.getByRole('button', { name: 'Создать анимацию объекта' }));
  fireEvent.click(screen.getByRole('button', { name: '▶ Проиграть' }));
  act(() => notify('invitation:open'));
  expect(screen.getByRole('button', { name: '▶ Проиграть' })).toBeInTheDocument();
  expect(screen.getByRole('slider', { name: 'Прогресс предпросмотра' })).toHaveValue('0');
  expect(bridge.clearPreview).toHaveBeenCalled();
  view.unmount(); expect(unsubscribe).toHaveBeenCalledOnce();
});
it('assigns an animation to a real page anchor using accessible controls', () => {
  const heading = document.createElement('h2'); heading.id = 'product-2'; heading.textContent = 'Product 2'; document.body.append(heading);
  const { bridge } = open();
  fireEvent.click(screen.getByRole('button', { name: 'Создать анимацию объекта' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Якоря' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'CSS-селектор' }), { target: { value: '#product-2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Добавить якорь' }));
  fireEvent.click(screen.getByRole('button', { name: '＋ Назначить выбранную анимацию' }));
  expect(bridge.configure).toHaveBeenLastCalledWith(expect.objectContaining({ bindings: [expect.objectContaining({ driver: 'scroll', targetId: 'envelope' })] }));
  heading.remove();
});
it('reports invalid saved data and remains usable without WebGL', () => {
  localStorage.setItem('test-scene', '{invalid');
  render(<SceneEditor storageKey="test-scene" initialProject={emptyProject()} />);
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  expect(screen.getByRole('status')).toHaveTextContent('Не удалось прочитать');
  expect(screen.getByText(/WebGL недоступен/)).toBeInTheDocument();
});
it('imports a validated project and can undo the replacement', async () => {
  open();
  const imported = { ...emptyProject(), objects: { envelope: { x: 8 } } };
  const file = new File([JSON.stringify(imported)], 'project.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: () => Promise.resolve(JSON.stringify(imported)) });
  fireEvent.change(screen.getByLabelText('Импорт проекта JSON'), { target: { files: [file] } });
  await waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Позиция X' })).toHaveValue(8));
  fireEvent.click(screen.getByRole('button', { name: '↶ Отменить' }));
  expect(screen.queryByRole('spinbutton', { name: 'Позиция X' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '↷ Повторить' }));
  expect(screen.getByRole('spinbutton', { name: 'Позиция X' })).toHaveValue(8);
});
it('rejects invalid imports without replacing the current project', async () => {
  const { bridge } = open();
  const file = new File(['invalid'], 'project.json');
  Object.defineProperty(file, 'text', { value: () => Promise.resolve('{"version":99}') });
  fireEvent.change(screen.getByLabelText('Импорт проекта JSON'), { target: { files: [file] } });
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Некорректный проект'));
  expect(bridge.configure).toHaveBeenLastCalledWith(emptyProject());
});
it('seeds the requested preset into an older saved project once, preserving edits and later deletion', async () => {
  const { BUILTIN_PRESETS } = await import('./presets');
  const initial = BUILTIN_PRESETS[0].project;
  localStorage.setItem('seeded-scene', JSON.stringify({ ...emptyProject(), objects: { envelope: { y: 2 } } }));
  const bridge = api();
  const view = render(<SceneEditor api={bridge} storageKey="seeded-scene" initialProject={initial} initialProjectRevision="circle-v1" />);
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  await waitFor(() => expect(bridge.configure).toHaveBeenLastCalledWith(expect.objectContaining({ objects: {}, clips: [expect.objectContaining({ id: initial.clips[0].id })] })));
  expect(JSON.parse(localStorage.getItem('seeded-scene')!).objects).toEqual({ envelope: { y: 2 } });
  view.unmount();
  localStorage.setItem('seeded-scene', JSON.stringify(emptyProject()));
  render(<SceneEditor api={bridge} storageKey="seeded-scene" initialProject={initial} initialProjectRevision="circle-v1" />);
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  await waitFor(() => expect(bridge.configure).toHaveBeenLastCalledWith(emptyProject()));
});
it('upgrades an already saved circle to the Header start once', async () => {
  const { BUILTIN_PRESETS, migrateHeaderStart } = await import('./presets');
  const initial = BUILTIN_PRESETS[0].project, saved = structuredClone(initial);
  saved.anchors[0].selector = '[data-scene-page="product/exocell-mask"] [data-scene-anchor="specialists-invitation"]';
  saved.anchors[0].endViewport = .75;
  localStorage.setItem('header-scene', JSON.stringify(saved));
  localStorage.setItem('header-scene:initial-revision', 'invitation-to-footer-circle-v1');
  const migrate = vi.fn(migrateHeaderStart), bridge = api();
  const view = render(<SceneEditor api={bridge} storageKey="header-scene" initialProject={initial} initialProjectRevision="header-to-footer-circle-v2" migrateInitialProject={migrate} />);
  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  await waitFor(() => expect(bridge.configure).toHaveBeenLastCalledWith(expect.objectContaining({ anchors: [expect.objectContaining({ selector: initial.anchors[0].selector, endViewport: .75 })] })));
  expect(migrate).toHaveBeenCalledOnce();
  view.unmount();
  render(<SceneEditor api={bridge} storageKey="header-scene" initialProject={initial} initialProjectRevision="header-to-footer-circle-v2" migrateInitialProject={migrate} />);
  expect(migrate).toHaveBeenCalledOnce();
});
