import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ObjectTree, useSceneVisibility } from './ObjectTree';
import type { SceneEditorAPI, SceneObjectInfo } from './sceneBridge';
import { EditorExtensionsContext } from './EditorExtensions';
import userEvent from '@testing-library/user-event';

afterEach(cleanup);
it('copies the object reference without displaying an extra field', async () => {
  const user = userEvent.setup();
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
  try {
    render(<EditorExtensionsContext.Provider value={{ sceneId: 'example', source: { componentId: 'Example', version: 'v1', sourceFile: 'scene.json' } }}>
      <Harness api={{ setHidden: vi.fn() } as unknown as SceneEditorAPI} />
    </EditorExtensionsContext.Provider>);
    await user.click(screen.getByRole('button', { name: 'Ссылка на объект: Конверт' }));
    expect(writeText).toHaveBeenCalledWith('scene://example/root\nscene.json');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText('scene://example/root')).not.toBeInTheDocument();
  } finally { writeText.mockRestore(); }
});
const objects: SceneObjectInfo[] = [
  { id: 'root', name: 'Конверт', depth: 0, channels: ['visible'] },
  { id: 'root/0', name: 'Клапан', depth: 1, channels: ['visible'] },
  { id: 'root/0/0', name: 'Декор', depth: 2, channels: ['visible'] },
  { id: 'other', name: 'Пол', depth: 0, channels: ['visible'] },
];
function Harness({ api, select = vi.fn(), highlight = vi.fn() }: { api: SceneEditorAPI; select?: (id: string) => void; highlight?: (id: string | null) => void }) {
  const visibility = useSceneVisibility(api, 'tree-test');
  return <ObjectTree objects={objects} selected="root" hidden={visibility.hidden} onToggle={visibility.toggle} solo={visibility.solo} onSolo={visibility.toggleSolo} canSolo canToggle onSelect={select} onHighlight={highlight} />;
}
it('toggles the icon independently of selection and mutes the complete branch', () => {
  const api = { setHidden: vi.fn() } as unknown as SceneEditorAPI, select = vi.fn(), highlight = vi.fn();
  render(<Harness api={api} select={select} highlight={highlight} />);
  fireEvent.click(screen.getByRole('button', { name: 'Скрыть Конверт' }));
  expect(select).not.toHaveBeenCalled(); expect(api.setHidden).toHaveBeenLastCalledWith(['root']);
  expect(screen.getByRole('button', { name: 'Показать Конверт' })).toHaveTextContent('×');
  for (const name of ['Конверт', 'Клапан', 'Декор']) expect(screen.getByRole('button', { name, exact: true }).closest('.scene-editor__object-row')).toHaveClass('scene-editor__object-row--hidden');
  expect(screen.getByRole('button', { name: 'Пол', exact: true }).closest('.scene-editor__object-row')).not.toHaveClass('scene-editor__object-row--hidden');
  expect(screen.getByRole('button', { name: 'Скрыть Клапан' })).toBeDisabled();
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Декор', exact: true })); expect(highlight).toHaveBeenLastCalledWith(null);
  fireEvent.click(screen.getByRole('button', { name: 'Клапан', exact: true })); expect(select).toHaveBeenCalledWith('root/0');
  fireEvent.click(screen.getByRole('button', { name: 'Показать Конверт' }));
  expect(screen.getByRole('button', { name: 'Скрыть Клапан' })).toHaveTextContent('↳');
  expect(api.setHidden).toHaveBeenLastCalledWith([]);
});
it('preserves independently hidden descendants when restoring a parent and across remounts', () => {
  const api = { setHidden: vi.fn() } as unknown as SceneEditorAPI;
  const view = render(<Harness api={api} />);
  fireEvent.click(screen.getByRole('button', { name: 'Скрыть Клапан' }));
  fireEvent.click(screen.getByRole('button', { name: 'Скрыть Конверт' }));
  fireEvent.click(screen.getByRole('button', { name: 'Показать Конверт' }));
  expect(api.setHidden).toHaveBeenLastCalledWith(['root/0']);
  view.unmount(); expect(api.setHidden).toHaveBeenLastCalledWith([]);
  render(<Harness api={api} />);
  expect(api.setHidden).toHaveBeenLastCalledWith(['root/0']);
  expect(screen.getByRole('button', { name: 'Показать Клапан' })).toHaveTextContent('×');
  expect(screen.getByRole('button', { name: 'Декор', exact: true }).closest('.scene-editor__object-row')).toHaveClass('scene-editor__object-row--hidden');
});
it('shows video anchors as selectable child rows without scene-object actions', () => {
  const selectAnchor = vi.fn();
  render(<ObjectTree objects={[{ id: 'scene-video', name: 'Видео', depth: 0, channels: [], video: true }]} selected="scene-video" hidden={[]} onToggle={vi.fn()} solo={null} onSolo={vi.fn()} canSolo={false} canToggle onSelect={vi.fn()} onHighlight={vi.fn()}
    videoAnchors={[{ id: 'start', name: 'Начало', time: 0, selector: '', hold: 0 }, { id: 'end', name: 'Конец', time: 10, selector: '', hold: 0 }]} selectedAnchor="end" onSelectAnchor={selectAnchor} />);
  const start = screen.getByRole('button', { name: 'Якорь видео 1: Начало' });
  expect(start.closest('[data-scene-video-anchor-id]')).toHaveAttribute('data-scene-video-anchor-id', 'start');
  expect(start).toHaveAttribute('aria-pressed', 'false');
  expect(start).not.toHaveAttribute('draggable', 'true');
  expect(screen.queryByRole('button', { name: 'Скрыть Начало' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Смотреть только: Начало' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Якорь видео 2: Конец' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(start);
  expect(selectAnchor).toHaveBeenCalledWith('start');
});
it('lets the eye override a hidden parent, switch the isolated branch, and restore the unchanged mask', () => {
  const api = { setHidden: vi.fn(), setSolo: vi.fn() } as unknown as SceneEditorAPI, select = vi.fn();
  const view = render(<Harness api={api} select={select} />);
  fireEvent.click(screen.getByRole('button', { name: 'Скрыть Конверт' }));
  const mask = localStorage.getItem('tree-test:hidden-objects');
  const eye = screen.getByRole('button', { name: 'Смотреть только: Клапан' });
  expect(eye).toBeEnabled(); fireEvent.click(eye);
  expect(api.setSolo).toHaveBeenLastCalledWith('root/0'); expect(select).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Завершить просмотр: Клапан' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Клапан', exact: true }).closest('.scene-editor__object-row')).not.toHaveClass('scene-editor__object-row--hidden');
  expect(screen.getByRole('button', { name: 'Декор', exact: true }).closest('.scene-editor__object-row')).not.toHaveClass('scene-editor__object-row--hidden');
  expect(screen.getByRole('button', { name: 'Скрыть Клапан' })).toHaveTextContent('×');
  expect(screen.getByRole('button', { name: 'Пол', exact: true }).closest('.scene-editor__object-row')).toHaveClass('scene-editor__object-row--hidden');
  fireEvent.click(screen.getByRole('button', { name: 'Смотреть только: Пол' }));
  expect(api.setSolo).toHaveBeenLastCalledWith('other');
  fireEvent.click(screen.getByRole('button', { name: 'Завершить просмотр: Пол' }));
  expect(api.setSolo).toHaveBeenLastCalledWith(null);
  expect(screen.getByRole('button', { name: 'Клапан', exact: true }).closest('.scene-editor__object-row')).toHaveClass('scene-editor__object-row--hidden');
  expect(localStorage.getItem('tree-test:hidden-objects')).toBe(mask);
  fireEvent.click(screen.getByRole('button', { name: 'Смотреть только: Клапан' }));
  view.unmount(); expect(api.setSolo).toHaveBeenLastCalledWith(null);
});
