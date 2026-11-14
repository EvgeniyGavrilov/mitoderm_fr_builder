import { act, cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createVideo } from '../video/model';
import { SceneEditorV2 } from './SceneEditor';
import { SceneEditor } from '../SceneEditor';
import { PRESETS_KEY, parseTimeline, initialTimeline, newTrack, zoomSpin } from './model';
import type { SceneEditorAPI } from '../sceneBridge';
import { useEditorAuthenticated } from '@app/auth/useEditorAuthenticated';
import { ComponentAnchors } from '../anchors/ComponentAnchors';
import { resolvePageTarget } from '../anchors/targets';
vi.mock('@app/versioning/EditingContext', () => ({ useTextEditingEnabled: () => true }));
vi.mock('@app/auth/useEditorAuthenticated', () => ({ useEditorAuthenticated: vi.fn(() => true) }));
beforeEach(() => { localStorage.clear(); vi.mocked(useEditorAuthenticated).mockReturnValue(true); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const api = (): SceneEditorAPI => ({ setEnabled: vi.fn(), configure: vi.fn(), setPlayback: vi.fn(), showAxes: vi.fn(), refresh: vi.fn(), objects: () => [{ id: 'envelope', name: 'Конверт', depth: 0, channels: ['x', 'y', 'z', 'ry', 'sx', 'opacity'] }, { id: 'card', name: 'Карточка', depth: 0, channels: ['x', 'y', 'z'] }], preview: vi.fn(), clearPreview: vi.fn(), highlight: vi.fn(), emit: vi.fn(), setProgress: vi.fn() });
function open(bridge = api()) {
  const view = render(<section data-testid="scene"><SceneEditorV2 api={bridge} storageKey="test" /></section>);

  fireEvent.click(screen.getByRole('button', { name: '◈ Редактор 3D · v2' }));
  return { ...view, bridge };
}
const stored = () => parseTimeline(localStorage.getItem('test:v2')!);
it('previews the entire path across unequal durations and empty steps, and still supports individual steps', () => {
  const project = initialTimeline();
  project.anchors = ['a', 'b', 'c', 'd'].map(id => ({ id, name: id, selector: `#${id}`, edge: 'start', viewport: 0 }));
  project.tracks = [{ ...newTrack('envelope'), steps: {
    a: { id: 'a', name: 'First', duration: 1000, easing: 'linear', frames: [{ at: 0, values: { x: 0 } }, { at: 1, values: { x: 10 } }] },
    b: { id: 'b', name: 'Second', duration: 2000, easing: 'linear', frames: [{ at: 0, values: { x: 0 } }, { at: 1, values: { x: 20 } }] },
  } }];
  const saved = JSON.stringify(project); localStorage.setItem('test:v2', saved);
  const { bridge } = open();
  const playback = vi.mocked(bridge.setPlayback!).mock.calls.at(-1)![0]!;
  fireEvent.click(screen.getByRole('tab', { name: '2 · Анимации' }));
  fireEvent.click(screen.getByText('Предпросмотр всего пути'));
  expect(screen.getByRole('option', { name: 'Весь путь' })).toBeInTheDocument();
  const selection = screen.getByRole('combobox', { name: 'Шаг предпросмотра' });
  fireEvent.change(selection, { target: { value: 'all' } });
  const slider = screen.getByRole('slider', { name: 'Прогресс всего пути' });
  for (const [progress, x] of [[0, 0], [.125, 5], [.25, 10], [.5, 20], [.75, 30], [1, 30], [.125, 5]]) {
    fireEvent.change(slider, { target: { value: String(progress) } });
    expect(playback.evaluate(0, false).values.envelope.x).toBeCloseTo(x);
  }
  fireEvent.change(selection, { target: { value: '1' } });
  expect(screen.getByRole('slider', { name: 'Прогресс шага' })).toBeInTheDocument();
  expect(playback.evaluate(0, false).values.envelope.x).toBeCloseTo(12.5);
  expect(localStorage.getItem('test:v2')).toBe(saved);
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к источнику' }));
  expect(playback.evaluate(0, false).values.envelope).toBeUndefined();
});
it('shows live scroll progress and the precise conflicting anchors without discarding saved steps', async () => {
  render(<><section id="start" /><section id="end" /></>);
  let offset = 0;
  vi.spyOn(document.querySelector('#start')!, 'getBoundingClientRect').mockImplementation(() => ({ top: -offset, height: 200 } as DOMRect));
  vi.spyOn(document.querySelector('#end')!, 'getBoundingClientRect').mockImplementation(() => ({ top: 1000 - offset, height: 200 } as DOMRect));
  const project = initialTimeline();
  project.anchors = ['start', 'end'].map(id => ({ id, name: id, selector: `#${id}`, edge: 'start', viewport: 0 }));
  project.tracks = [{ ...newTrack('envelope'), steps: { start: zoomSpin } }];
  localStorage.setItem('test:v2', JSON.stringify(project));
  open();
  const status = screen.getByRole('status', { name: 'Состояние воспроизведения' });
  expect(status).toHaveTextContent('Скролл · шаг 1 · 0%');
  offset = 500; fireEvent.scroll(window);
  await waitFor(() => expect(status).toHaveTextContent('Скролл · шаг 1 · 50%'));
  fireEvent.click(screen.getByRole('button', { name: 'Поднять якорь 2' }));
  expect(status).toHaveTextContent('1 «end»'); expect(status).toHaveTextContent('2 «start»');
  expect(status).toHaveTextContent('-1000 px');
  fireEvent.click(screen.getByRole('button', { name: '↶ Отменить' }));
  expect(stored().tracks[0].steps.start).toEqual(zoomSpin);
  expect(status).toHaveTextContent('Скролл · шаг 1 · 50%');
  fireEvent.click(screen.getByRole('tab', { name: '2 · Анимации' }));
  fireEvent.click(screen.getByText('Предпросмотр всего пути'));
  fireEvent.change(screen.getByRole('slider', { name: 'Прогресс шага' }), { target: { value: '.8' } });
  expect(status).toHaveTextContent('Ручной предпросмотр');
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к скроллу / источнику' }));
  expect(status).toHaveTextContent('Скролл · шаг 1 · 50%');
});
it('inserts a picked component before the last anchor and replaces a target without losing its settings', () => {
  render(<ComponentAnchors componentId="Products" identity="catalog"><section aria-label="Каталог"><h2>Каталог</h2><a href="/product/mask" data-scene-item="product:mask" data-scene-label="Маска">Маска</a></section></ComponentAnchors>);
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать на странице' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Тип выбора якоря' }), { target: { value: 'component' } });
  fireEvent.click(screen.getByRole('heading', { name: 'Каталог' }));
  const initial = stored();
  expect(initial.anchors).toHaveLength(3); expect(initial.tracks).toHaveLength(0);
  expect(resolvePageTarget(initial.anchors[1].selector)).toBe(screen.getByRole('region', { name: 'Каталог' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Конец блока 2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать элемент для якоря 2' }));
  fireEvent.click(screen.getByRole('link', { name: 'Маска' }));
  const replaced = stored();
  expect(replaced.anchors).toHaveLength(3);
  expect(replaced.anchors[1]).toMatchObject({ id: initial.anchors[1].id, edge: 'end' });
  expect(resolvePageTarget(replaced.anchors[1].selector)).toBe(screen.getByRole('link', { name: 'Маска' }));
  expect(screen.queryByRole('dialog', { name: 'Выбор якоря на странице' })).not.toBeInTheDocument();
});
it('searches stable list entries, highlights them and inserts at the selected position', () => {
  render(<ComponentAnchors componentId="Products" identity="catalog"><section aria-label="Каталог"><a data-scene-item="mask" data-scene-label="Маска" href="/mask">Маска</a><a data-scene-item="cream" data-scene-label="Крем" href="/cream">Крем</a></section></ComponentAnchors>);
  open();
  fireEvent.change(screen.getByRole('combobox', { name: 'Место нового якоря' }), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Найти заголовки и секции' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Поиск якоря' }), { target: { value: 'Маска' } });
  const result = screen.getByRole('button', { name: /Элемент списка.*Маска/ });
  expect(screen.queryByRole('button', { name: /Элемент списка.*Крем/ })).not.toBeInTheDocument();
  fireEvent.mouseEnter(result); expect(document.querySelector('.scene-anchor-highlight')).not.toBeNull();
  fireEvent.click(result);
  expect(resolvePageTarget(stored().anchors[0].selector)).toBe(screen.getByRole('link', { name: 'Маска' }));
  expect(stored().anchors[0].selector).not.toMatch(/nth-/);
});
it('keeps its DOM outside the scene and builds four empty steps from five shared anchors', () => {
  const { bridge } = open();
  expect(screen.getByTestId('scene')).toBeEmptyDOMElement();
  for (let i = 0; i < 3; i++) fireEvent.click(screen.getAllByRole('button', { name: '＋ Якорь после' })[i]);
  fireEvent.click(screen.getByRole('tab', { name: '2 · Анимации' }));
  expect(screen.getAllByRole('article')).toHaveLength(4);
  expect(stored().tracks).toHaveLength(0);
  fireEvent.change(screen.getByRole('combobox', { name: 'Пресет шага 1' }), { target: { value: 'zoom-spin-360' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Пресет шага 2' }), { target: { value: 'zoom-spin-360' } });
  expect(stored().tracks).toHaveLength(1);
  expect(Object.keys(stored().tracks[0].steps)).toHaveLength(2);
  expect(bridge.showAxes).toHaveBeenLastCalledWith('envelope');
  fireEvent.click(screen.getByRole('button', { name: 'Карточка' }));
  expect(screen.getAllByText('Пустой шаг · удержание предыдущего состояния')).toHaveLength(4);
  expect(bridge.showAxes).toHaveBeenLastCalledWith('card');
});
it('locks the inherited start, requires a name and saves the preset before assigning the step', () => {
  open();
  fireEvent.click(screen.getAllByRole('button', { name: '＋ Якорь после' })[0]);
  fireEvent.click(screen.getByRole('tab', { name: '2 · Анимации' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Пресет шага 1' }), { target: { value: 'zoom-spin-360' } });
  const step = within(screen.getByRole('article', { name: 'Шаг 2' }));
  fireEvent.click(step.getByRole('button', { name: 'Создать анимацию шага' }));
  expect(step.getByRole('button', { name: 'Сохранить и применить шаг' })).toBeDisabled();
  fireEvent.click(step.getByRole('button', { name: 'Кадр 1: 0 ms, начало заблокировано' }));
  expect(step.getByText('Начальное состояние (только чтение)')).toBeInTheDocument();
  expect(step.queryByRole('spinbutton', { name: 'Позиция Z' })).not.toBeInTheDocument();
  fireEvent.click(step.getByRole('button', { name: /^Кадр 2:/ }));
  expect(step.getByRole('spinbutton', { name: 'Позиция Z' })).toHaveValue(2);
  const orbit = stored().presets.find(preset => preset.path?.type === 'orbit')!;
  fireEvent.change(screen.getByRole('combobox', { name: 'Пресет шага 1' }), { target: { value: orbit.id } });
  expect(step.getByRole('spinbutton', { name: 'Позиция Z' })).toHaveValue(0);
  fireEvent.change(screen.getByRole('combobox', { name: 'Пресет шага 1' }), { target: { value: 'zoom-spin-360' } });
  expect(step.getByRole('spinbutton', { name: 'Позиция Z' })).toHaveValue(2);
  fireEvent.change(step.getByRole('spinbutton', { name: 'Позиция Z' }), { target: { value: '4' } });
  fireEvent.change(step.getByRole('textbox', { name: 'Название анимации' }), { target: { value: 'Дальше вперёд' } });
  fireEvent.click(step.getByRole('button', { name: 'Сохранить и применить шаг' }));
  const saved = stored(), clip = saved.tracks[0].steps[saved.anchors[1].id];
  expect(clip.name).toBe('Дальше вперёд'); expect(clip.frames[0].values.z).toBe(2);
  expect(JSON.parse(localStorage.getItem(PRESETS_KEY)!).some((p: { name: string }) => p.name === clip.name)).toBe(true);
});
it('does not apply an unsaved animation if storage fails and retains the draft on scene events', () => {
  const bridge = api(); let notify = (_: string) => {};
  bridge.onEvent = listener => { notify = listener; return () => {}; };
  open(bridge); fireEvent.click(screen.getByRole('tab', { name: '2 · Анимации' }));
  fireEvent.click(screen.getByRole('button', { name: 'Создать анимацию шага' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Название анимации' }), { target: { value: 'Черновик' } });
  fireEvent.click(screen.getByRole('button', { name: 'Проиграть' }));
  act(() => notify('invitation:open'));
  expect(screen.getByRole('textbox', { name: 'Название анимации' })).toHaveValue('Черновик');
  expect(screen.getByRole('button', { name: 'Проиграть' })).toBeInTheDocument();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить и применить шаг' }));
  expect(screen.getByRole('status', { name: 'Состояние проекта' })).toHaveTextContent('quota');
  expect(localStorage.getItem('test:v2')).toBeNull();
  expect(screen.getByText('Пустой шаг · удержание предыдущего состояния')).toBeInTheDocument();
});
it('locks the inherited trajectory origin and spin while keeping Bezier handles editable', () => {
  open(); fireEvent.click(screen.getByRole('tab', { name: '2 · Анимации' }));
  fireEvent.click(screen.getByRole('button', { name: 'Создать анимацию шага' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Тип траектории' }), { target: { value: 'orbit' } });
  expect(screen.getByRole('spinbutton', { name: 'Центр орбиты X' })).toBeDisabled();
  expect(screen.getByRole('spinbutton', { name: 'Радиус 1' })).toBeEnabled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Отдельное вращение' }));
  expect(screen.getByRole('spinbutton', { name: 'Начальный угол вращения, °' })).toBeDisabled();
  expect(screen.getByRole('spinbutton', { name: 'Обороты вокруг своей оси' })).toBeEnabled();
  fireEvent.change(screen.getByRole('combobox', { name: 'Тип траектории' }), { target: { value: 'bezier' } });
  expect(screen.getByRole('spinbutton', { name: 'Координата X' })).toBeDisabled();
  expect(screen.getByRole('spinbutton', { name: 'Выходная ручка X' })).toBeEnabled();
  fireEvent.change(screen.getByRole('combobox', { name: 'Точка пути' }), { target: { value: '1' } });
  expect(screen.getByRole('spinbutton', { name: 'Координата X' })).toBeEnabled();
});
it('keeps presets independent of targets and restores deleted anchor intervals with undo', () => {
  open();
  fireEvent.click(screen.getByRole('tab', { name: 'Пресеты' }));
  fireEvent.click(screen.getByRole('button', { name: '＋ Новый пресет' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Название анимации' }), { target: { value: 'Мой пресет' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить пресет' }));
  expect(stored().tracks).toHaveLength(0);
  fireEvent.click(screen.getByRole('tab', { name: '1 · Якоря' }));
  fireEvent.click(screen.getAllByRole('button', { name: '＋ Якорь после' })[0]);
  fireEvent.click(screen.getByRole('tab', { name: '2 · Анимации' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Пресет шага 1' }), { target: { value: 'zoom-spin-360' } });
  fireEvent.click(screen.getByRole('tab', { name: '1 · Якоря' }));
  fireEvent.click(screen.getByRole('button', { name: 'Удалить якорь 2' }));
  expect(stored().tracks[0].steps).toEqual({});
  fireEvent.click(screen.getByRole('button', { name: '↶ Отменить' }));
  expect(stored().anchors).toHaveLength(3); expect(Object.keys(stored().tracks[0].steps)).toHaveLength(1);
});
it('switches v1/v2 without altering the v1 save and exposes each editor directly', () => {
  const legacy = '{"version":1,"objects":{},"anchors":[],"clips":[],"bindings":[]}';
  localStorage.setItem('test', legacy);
  const bridge = api(); render(<SceneEditor api={bridge} storageKey="test" />);
  expect(screen.queryByRole('combobox', { name: 'Версия редактора сцены' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  expect(screen.getByRole('combobox', { name: 'Версия редактора сцены' })).toHaveValue('2');
  fireEvent.change(screen.getByRole('combobox', { name: 'Версия редактора сцены' }), { target: { value: '1' } });
  expect(screen.getByRole('button', { name: /Редактор 3D/ })).toHaveTextContent('◈ Редактор 3D');

  fireEvent.click(screen.getByRole('button', { name: /Редактор 3D/ }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Версия редактора сцены' }), { target: { value: '2' } });
  expect(screen.getByRole('button', { name: /Редактор 3D/ })).toBeEnabled();
  expect(bridge.setEnabled).not.toHaveBeenCalledWith(false);
  expect(localStorage.getItem('test')).toBe(legacy);
});
it('does not expose either editor version to unauthenticated visitors', () => {
  vi.mocked(useEditorAuthenticated).mockReturnValue(false);
  render(<SceneEditor api={api()} />);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

it('does not measure page anchors when scrolling the editor settings or tree', async () => {
  render(<div data-testid="page-scroll"><section id="start" /><section id="end" /></div>);
  const measure = vi.spyOn(document.querySelector('#start')!, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 200 } as DOMRect);
  vi.spyOn(document.querySelector('#end')!, 'getBoundingClientRect').mockReturnValue({ top: 1000, height: 200 } as DOMRect);
  const project = initialTimeline();
  project.anchors = ['start', 'end'].map(id => ({ id, name: id, selector: `#${id}`, edge: 'start', viewport: 0 }));
  localStorage.setItem('test:v2', JSON.stringify(project)); open(); measure.mockClear();
  fireEvent.scroll(screen.getByRole('tabpanel')); fireEvent.scroll(document.querySelector('.scene-editor__objects')!);
  expect(measure).not.toHaveBeenCalled();
  for (let i = 0; i < 100; i++) fireEvent.scroll(screen.getByTestId('page-scroll'));
  expect(measure).not.toHaveBeenCalled();
  await waitFor(() => expect(measure).toHaveBeenCalledOnce());
  fireEvent.scroll(window); await waitFor(() => expect(measure).toHaveBeenCalledTimes(2));
});

it('edits an assigned preset in place, retains an explicit copy action, and clears every matching step on delete', () => {
  const project = initialTimeline();
  project.anchors = ['a', 'b', 'c'].map(id => ({ id, name: id, selector: `#${id}`, edge: 'start', viewport: 0 }));
  project.presets = [structuredClone(zoomSpin)];
  project.tracks = [{ ...newTrack('envelope'), steps: { a: zoomSpin, b: zoomSpin } }, { ...newTrack('card'), steps: { a: zoomSpin } }];
  localStorage.setItem('test:v2', JSON.stringify(project)); open();
  fireEvent.click(screen.getByRole('tab', { name: '2 · Анимации' }));
  fireEvent.click(within(screen.getByRole('article', { name: 'Шаг 1' })).getByRole('button', { name: 'Изменить анимацию' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Название анимации' }), { target: { value: 'Обновлённый пресет' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить и применить шаг' }));
  expect(stored().presets).toHaveLength(1); expect(stored().presets[0].id).toBe(zoomSpin.id);
  expect(stored().tracks.every(track => Object.values(track.steps).every(clip => clip.name === 'Обновлённый пресет'))).toBe(true);
  fireEvent.click(screen.getByRole('tab', { name: 'Пресеты' }));
  fireEvent.click(screen.getByText('Обновлённый пресет', { selector: 'summary' }));
  expect(screen.getByRole('button', { name: 'Редактировать', exact: true })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Создать копию' }));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить пресет' }));
  expect(stored().presets).toHaveLength(2); expect(stored().presets[1].id).not.toBe(zoomSpin.id);
  const original = screen.getByText('Обновлённый пресет', { selector: 'summary' }).closest('details')!;
  fireEvent.click(within(original).getByRole('button', { name: 'Удалить из библиотеки' }));
  expect(stored().presets).toHaveLength(1); expect(stored().tracks.every(track => Object.keys(track.steps).length === 0)).toBe(true);
  fireEvent.click(screen.getByRole('tab', { name: '2 · Анимации' }));
  expect(screen.getAllByText('Пустой шаг · удержание предыдущего состояния')).toHaveLength(2);
});

it('shows only the anchors tab for video and restores the full menu for 3D objects', () => {
  const bridge = api(), objects = bridge.objects();
  bridge.objects = () => [...objects, { id: 'scene-video', name: 'Видео', depth: 0, channels: [], video: true }];
  bridge.video = () => createVideo('/video.mp4', 'Видео', 10);
  bridge.previewVideo = vi.fn();
  open(bridge);
  fireEvent.click(screen.getByRole('button', { name: 'Видео' }));
  expect(screen.getAllByRole('tab')).toHaveLength(1);
  expect(screen.getByRole('tab', { name: 'Якоря' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('slider', { name: 'Таймкод предпросмотра видео' })).toBeInTheDocument();
  expect(screen.queryByRole('checkbox', { name: /Оси объекта/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Конверт' }));
  expect(screen.getAllByRole('tab')).toHaveLength(4);
});
