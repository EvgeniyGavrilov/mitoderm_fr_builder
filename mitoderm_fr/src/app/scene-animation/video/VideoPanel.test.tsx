import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { AddVideo, VideoPanel } from './VideoPanel';
import { createVideo } from './model';
import type { SceneEditorAPI } from '../sceneBridge';
import { uploadVideo, videoMetadata } from './media';
vi.mock('./media', () => ({ uploadVideo: vi.fn(), videoMetadata: vi.fn() }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function api() {
  let config = createVideo('/video.mp4', 'Test', 10);
  return { video: () => config, setVideo: vi.fn(value => { config = value; }), previewVideo: vi.fn(), playVideo: vi.fn(), setVideoSource: vi.fn(),
    videoStatus: () => ({ time: 0, target: 0, rate: 0, preview: false, playing: false, error: '', warning: '' }) } as unknown as SceneEditorAPI;
}
function ControlledPanel({ bridge }: { bridge: SceneEditorAPI }) {
  const [selected, setSelected] = useState<string | null>(null);
  return <><button type="button" onClick={() => setSelected(null)}>Выбрать видео</button><VideoPanel api={bridge} selectedAnchorId={selected} onSelectAnchor={setSelected} /></>;
}
function renderPanel(bridge: SceneEditorAPI) { return render(<ControlledPanel bridge={bridge} />); }
it('enables autoplay for the video itself without changing its anchors', () => {
  const bridge = api(), anchors = bridge.video!()!.anchors;
  renderPanel(bridge);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Автовоспроизведение видео' }));
  expect(bridge.video!()).toMatchObject({ autoplay: true, anchors });
  expect(screen.queryByLabelText('Контейнер общей прокрутки')).not.toBeInTheDocument();
  expect(screen.getByText('Видеоплеер · секции по таймкоду')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Автовоспроизведение видео' }));
  expect(bridge.video!()!.autoplay).toBe(false);
  expect(screen.getByLabelText('Контейнер общей прокрутки')).toBeInTheDocument();
});
it('keeps repeat disabled by default and saves it as a separate video setting', () => {
  const bridge = api(); renderPanel(bridge);
  const repeat = screen.getByRole('checkbox', { name: 'Повторять видео' });
  expect(repeat).not.toBeChecked();
  fireEvent.click(repeat); expect(bridge.video!()!.loop).toBe(true);
  fireEvent.click(repeat); expect(bridge.video!()!.loop).toBe(false);
});
it('switches between the WebGL and native HTML video renderers', () => {
  const bridge = api(); renderPanel(bridge);
  const checkbox = screen.getByRole('checkbox', { name: 'Использовать WebGL' });
  expect(checkbox).toBeChecked();
  fireEvent.click(checkbox);
  expect(bridge.video!().useWebGL).toBe(false);
  fireEvent.click(checkbox);
  expect(bridge.video!().useWebGL).toBe(true);
});

it('enables capped catch-up playback and anchor resets', () => {
  const bridge = api(); renderPanel(bridge);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Догоняющее воспроизведение' }));
  expect(bridge.video!().catchUp).toBe(true);
  const rate = screen.getByLabelText('Максимальная скорость догоняния, ×');
  fireEvent.change(rate, { target: { value: '2' } }); fireEvent.blur(rate);
  expect(bridge.video!().catchUpRate).toBe(2);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Сбрасывать видео на якоре' }));
  expect(bridge.video!().resetOnAnchor).toBe(true);
  const reverse = screen.getByRole('checkbox', { name: 'Обратное догоняющее воспроизведение' });
  expect(reverse).not.toBeChecked();
  fireEvent.click(reverse);
  expect(bridge.video!()).toMatchObject({ reverseCatchUp: true, resetOnAnchor: true, catchUpRate: 2 });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Догоняющее воспроизведение' }));
  expect(screen.queryByRole('checkbox', { name: 'Обратное догоняющее воспроизведение' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Догоняющее воспроизведение' }));
  expect(screen.getByRole('checkbox', { name: 'Обратное догоняющее воспроизведение' })).toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Обратное догоняющее воспроизведение' }));
  expect(bridge.video!().reverseCatchUp).toBe(false);
});

it('selects video, custom and adaptive render FPS independently from the measured source FPS', () => {
  const bridge = api(); bridge.setVideo!({ ...bridge.video!()!, sourceFps: 24, sourceFrameRateType: 'constant' });
  renderPanel(bridge);
  const select = screen.getByLabelText('Частота рендера');
  expect(select).toHaveValue('video');
  fireEvent.change(select, { target: { value: 'custom' } });
  expect(bridge.video!()).toMatchObject({ sourceFps: 24, renderFpsMode: 'custom', customFps: 24 });
  const input = screen.getByLabelText('FPS рендера');
  fireEvent.change(input, { target: { value: '12' } }); fireEvent.blur(input);
  expect(bridge.video!().customFps).toBe(12);
  fireEvent.change(select, { target: { value: 'adaptive' } });
  expect(bridge.video!()).toMatchObject({ renderFpsMode: 'adaptive', customFps: 12 });
  fireEvent.change(select, { target: { value: 'video' } });
  expect(bridge.video!()).toMatchObject({ renderFpsMode: 'video', sourceFps: 24, customFps: 12 });
});

it('edits a separate route, calculates section heights and allows clearing numeric drafts before committing', () => {
  const bridge = api(); renderPanel(bridge);
  const density = screen.getByLabelText('Пикселей прокрутки на секунду видео');
  fireEvent.change(density, { target: { value: '' } }); expect(bridge.setVideo).not.toHaveBeenCalled();
  fireEvent.change(density, { target: { value: '1200' } }); fireEvent.blur(density);
  expect(bridge.video!()!.pixelsPerSecond).toBe(1200);
  expect(screen.getByText('12000 px')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Расчёт по скорости скролла' }));
  expect(bridge.video!()!.useScrollSpeed).toBe(true);
  fireEvent.change(screen.getByRole('slider', { name: 'Таймкод предпросмотра видео' }), { target: { value: 5 } });
  fireEvent.click(screen.getByRole('button', { name: 'Добавить якорь в текущем таймкоде' }));
  expect(bridge.video!()!.anchors.map(a => a.time)).toEqual([0, 5, 10]);
  fireEvent.change(screen.getByLabelText('Секция видео 2'), { target: { value: '#content' } });
  expect(bridge.video!()!.anchors[1].selector).toBe('#content');
  fireEvent.click(screen.getByRole('button', { name: 'Удалить таймкод 2' })); expect(bridge.video!()!.anchors).toHaveLength(2);
});
it('shows autoplay for a slide whose selected component is a scene', () => {
  const bridge = api(), current = bridge.video!()!;
  bridge.setVideo!({ ...current, anchors: [{ ...current.anchors[0], selector: '#child-scene' }, { ...current.anchors[1], selector: '#plain' }] });
  render(<><section id="child-scene" data-readiness-provider="scene" /><section id="plain" /></>);
  renderPanel(bridge);
  fireEvent.click(screen.getByRole('button', { name: /Якорь 1: Начало/ }));
  const autoplay = screen.getByRole('checkbox', { name: 'Автовоспроизведение сцены 1' });
  fireEvent.click(autoplay);
  expect(bridge.video!()!.anchors[0].autoplay).toBe(true);
  expect(bridge.video!()!.anchors[1].autoplay).toBeUndefined();
});

it('previews on the canvas and releases manual control on unmount', () => {
  const bridge = api(); const view = renderPanel(bridge);
  fireEvent.change(screen.getByRole('slider', { name: 'Таймкод предпросмотра видео' }), { target: { value: 4 } });
  expect(bridge.previewVideo).toHaveBeenLastCalledWith(4);
  fireEvent.click(screen.getByRole('button', { name: 'Проиграть видео' })); expect(bridge.playVideo).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Остановить предпросмотр видео' })); expect(bridge.previewVideo).toHaveBeenLastCalledWith(null);
  view.unmount(); expect(bridge.previewVideo).toHaveBeenLastCalledWith(null);
});
it('loads a permanent URL with metadata and selects the video object', async () => {
  vi.mocked(videoMetadata).mockResolvedValue({ duration: 12, sourceFps: 24, sourceFrameRateType: 'constant' });
  const bridge = api(), selected = vi.fn();
  render(<AddVideo api={bridge} source={{ componentId: 'Example', version: 'v1', sourceFile: 'scene.json' }} onSelect={selected} />);
  fireEvent.click(screen.getByRole('button', { name: 'Заменить видео' }));
  fireEvent.change(screen.getByLabelText('Ссылка на видео'), { target: { value: '/test.mp4' } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Загрузить по ссылке' })));
  expect(bridge.video!()!.duration).toBe(12); expect(bridge.video!()!.src).toBe('/test.mp4'); expect(selected).toHaveBeenCalledWith('scene-video');
  expect(uploadVideo).not.toHaveBeenCalled();
});

it('aborts loading when the component changes and ignores late completion while a newer load is pending', async () => {
  let finishOld!: (value: { duration: number }) => void, finishNew!: (value: { duration: number }) => void;
  vi.mocked(videoMetadata).mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve; }))
    .mockImplementationOnce(() => new Promise(resolve => { finishNew = resolve; }));
  const bridge = api(), selected = vi.fn(), source = { componentId: 'Example', version: 'v1', sourceFile: 'scene.json' };
  const view = render(<AddVideo api={bridge} source={source} onSelect={selected} />);
  fireEvent.click(screen.getByRole('button', { name: 'Заменить видео' }));
  fireEvent.change(screen.getByLabelText('Ссылка на видео'), { target: { value: '/old.mp4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Загрузить по ссылке' }));
  const signal = vi.mocked(videoMetadata).mock.calls.at(-1)![1]!;
  view.rerender(<AddVideo api={bridge} source={{ ...source, version: 'v2' }} onSelect={selected} />);
  expect(signal.aborted).toBe(true);
  fireEvent.change(screen.getByLabelText('Ссылка на видео'), { target: { value: '/new.mp4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Загрузить по ссылке' }));
  await act(async () => finishOld({ duration: 4 }));
  expect(bridge.setVideo).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent('Читаем и сохраняем видео');
  await act(async () => finishNew({ duration: 12 }));
  expect(bridge.video!().src).toBe('/new.mp4');
  expect(selected).toHaveBeenCalledOnce();
});

it('does not start an upload when metadata completes after unmount', async () => {
  let finish!: (value: { duration: number }) => void;
  vi.mocked(videoMetadata).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  vi.mocked(uploadVideo).mockClear();
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => 'blob:test'); static revokeObjectURL = vi.fn(); });
  const bridge = api(), selected = vi.fn();
  const view = render(<AddVideo api={bridge} source={{ componentId: 'Example', version: 'v1', sourceFile: 'scene.json' }} onSelect={selected} />);
  fireEvent.click(screen.getByRole('button', { name: 'Заменить видео' }));
  fireEvent.change(screen.getByLabelText('Файл видео'), { target: { files: [new File(['video'], 'test.webm')] } });
  view.unmount();
  await act(async () => finish({ duration: 12 }));
  expect(uploadVideo).not.toHaveBeenCalled();
  expect(bridge.setVideo).not.toHaveBeenCalled();
  expect(selected).not.toHaveBeenCalled();
});

it('marks anchors on the sticky timeline, selects their settings and prevents duplicate timestamps', () => {
  const bridge = api(); renderPanel(bridge);
  const add = screen.getByRole('button', { name: 'Добавить якорь в текущем таймкоде' });
  expect(add).toBeDisabled();
  const slider = screen.getByRole('slider', { name: 'Таймкод предпросмотра видео' });
  expect(slider.closest('.scene-v2__sticky')).not.toBeNull();
  fireEvent.change(slider, { target: { value: 3 } }); fireEvent.click(add);
  expect(bridge.video!()!.anchors.map(a => a.time)).toEqual([0, 3, 10]);
  expect(add).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 1: Начало, 0 с' }));
  expect(bridge.previewVideo).toHaveBeenLastCalledWith(0);
  expect(screen.getByLabelText('Секция видео 1').closest('.scene-video__anchor')).not.toBeNull();
  expect(screen.queryByLabelText('Секция видео 2')).not.toBeInTheDocument();
});

it('sets the scroll source independently from the story wrapper and can choose page scrolling', () => {
  const bridge = api(); renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  fireEvent.change(screen.getByLabelText('Контейнер общей прокрутки'), { target: { value: '#scroll' } });
  expect(bridge.video!()!.scrollContainer).toBe('#scroll');
  expect(bridge.video!()!.wrapper).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Вся страница' }));
  expect(bridge.video!()!.scrollContainer).toBe('html');
});

it('edits smoothing without resetting playback on every slider movement and can disable it', () => {
  const bridge = api(); renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  const slider = screen.getByRole('slider', { name: 'Плавность перемотки' });
  fireEvent.change(slider, { target: { value: 300 } });
  expect(bridge.setVideo).not.toHaveBeenCalled();
  fireEvent.pointerUp(slider); expect(bridge.video!()!.smoothingMs).toBe(300);
  const input = screen.getByLabelText('Сглаживание, мс');
  fireEvent.change(input, { target: { value: '' } }); expect(bridge.video!()!.smoothingMs).toBe(300);
  fireEvent.change(input, { target: { value: '0' } }); fireEvent.blur(input);
  expect(bridge.video!()!.smoothingMs).toBe(0);
});

it('saves a CSS class for the automatically mounted video layer', () => {
  const bridge = api(); renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  fireEvent.change(screen.getByLabelText('CSS-класс фонового слоя'), { target: { value: 'product-video' } });
  expect(bridge.video!()!.backdropClass).toBe('product-video');
});

it('persists the configurable scroll cap and anchor z-index without erasing smoothing', () => {
  const bridge = api(); bridge.setVideo!({ ...bridge.video!()!, smoothingMs: 300 }); renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Включить ограничения скорости' }));
  expect(bridge.video!()!.limitScrollToVideo).toBe(true);
  const accumulation = screen.getByRole('checkbox', { name: 'Накапливать прокрутку' });
  expect(accumulation).toBeChecked();
  fireEvent.click(accumulation); expect(bridge.video!()!.accumulateScroll).toBe(false);
  const rate = screen.getByLabelText('Максимальная скорость видео, ×');
  expect(rate).toHaveValue(1);
  fireEvent.change(rate, { target: { value: '' } });
  expect(rate).toHaveValue(null);
  expect(bridge.video!()!.maxScrollVideoRate).toBeUndefined();
  fireEvent.change(rate, { target: { value: '2.5' } }); fireEvent.blur(rate);
  expect(bridge.video!()!.maxScrollVideoRate).toBe(2.5);
  fireEvent.change(rate, { target: { value: '0' } }); fireEvent.blur(rate);
  expect(rate).toHaveValue(2.5);
  expect(screen.getByRole('slider', { name: 'Плавность перемотки' })).toBeDisabled();
  expect(bridge.video!()!.smoothingMs).toBe(300);
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 1: Начало, 0 с' }));
  const index = screen.getByLabelText('Z-index секции 1');
  fireEvent.change(index, { target: { value: '7' } }); fireEvent.blur(index);
  expect(bridge.video!()!.anchors[0].zIndex).toBe(7);
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать видео' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Включить ограничения скорости' }));
  expect(screen.getByRole('slider', { name: 'Плавность перемотки' })).not.toBeDisabled();
  expect(bridge.video!()!.maxScrollVideoRate).toBe(2.5);
  expect(bridge.video!()!.accumulateScroll).toBe(false);
});

it('edits and preserves the relative accumulated tail coefficient', () => {
  const bridge = api(); bridge.setVideo!({ ...bridge.video!()!, limitScrollToVideo: true });
  renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  const input = screen.getByLabelText('Замедление хвоста, коэффициент');
  expect(input).toHaveValue(0);
  fireEvent.change(input, { target: { value: '0.6' } }); fireEvent.blur(input);
  expect(bridge.video!()!.scrollTailFactor).toBe(.6);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Включить ограничения скорости' }));
  expect(bridge.video!()!.scrollTailFactor).toBe(.6);
});

it('toggles sticky exit separately from the speed limit', () => {
  const bridge = api(); renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  const checkbox = screen.getByRole('checkbox', { name: 'Уходить вместе с последней секцией (sticky)' });
  expect(checkbox).not.toBeChecked(); fireEvent.click(checkbox);
  expect(bridge.video!()!.stickyExit).toBe(true);
  expect(bridge.video!()!.limitScrollToVideo).toBeFalsy();
  fireEvent.click(checkbox); expect(bridge.video!()!.stickyExit).toBe(false);
});

it('configures outgoing segments, shows inheritance and keeps overrides when the master switch is off', () => {
  const bridge = api(); bridge.setVideo!({ ...bridge.video!()!, limitScrollToVideo: true, maxScrollVideoRate: 3 });
  renderPanel(bridge);
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 1: Начало, 0 с' }));
  let mode = screen.getByLabelText('Ограничение скорости участка 1');
  expect(mode).toHaveValue('global');
  expect(screen.getByRole('option', { name: 'Общий лимит — 3×' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Ограничение скорости участка 2')).toBeNull();
  fireEvent.change(mode, { target: { value: 'custom' } });
  const rate = screen.getByLabelText('Максимальная скорость участка 1, ×');
  expect(rate).toHaveValue(3);
  fireEvent.change(rate, { target: { value: '.5' } }); fireEvent.blur(rate);
  expect(bridge.video!()!.anchors[0].maxScrollVideoRate).toBe(.5);
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать видео' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Включить ограничения скорости' }));
  expect(bridge.video!()!.anchors[0].maxScrollVideoRate).toBe(.5);
  expect(screen.getByText('Ограничения выключены для всех участков. Настройки сохраняются.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 1: Начало, 0 с' }));
  mode = screen.getByLabelText('Ограничение скорости участка 1');
  fireEvent.change(mode, { target: { value: 'unlimited' } });
  expect(bridge.video!()!.anchors[0].maxScrollVideoRate).toBeNull();
  fireEvent.change(mode, { target: { value: 'global' } });
  expect(bridge.video!()!.anchors[0].maxScrollVideoRate).toBeUndefined();
});

it('edits anchor accumulation separately from the global setting and exposes mandatory terminal reset', () => {
  const bridge = api(); bridge.setVideo!({ ...bridge.video!()!, limitScrollToVideo: true, accumulateScroll: true });
  renderPanel(bridge);
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 1: Начало, 0 с' }));
  const mode = screen.getByLabelText('Накопление прокрутки участка 1');
  expect(mode).toHaveValue('global');
  fireEvent.change(mode, { target: { value: 'off' } }); expect(bridge.video!()!.anchors[0].accumulateScroll).toBe(false);
  expect(bridge.video!()!.accumulateScroll).toBe(true);
  fireEvent.change(mode, { target: { value: 'on' } }); expect(bridge.video!()!.anchors[0].accumulateScroll).toBe(true);
  fireEvent.change(mode, { target: { value: 'global' } }); expect(bridge.video!()!.anchors[0].accumulateScroll).toBeUndefined();
  fireEvent.click(screen.getByLabelText('Сброс накопления на якоре 1'));
  expect(bridge.video!()!.anchors[0].resetScrollOnEnter).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 2: Конец, 10 с' }));
  const last = screen.getByLabelText('Сброс накопления на якоре 2');
  expect(last).toBeChecked(); expect(last).toBeDisabled();
  expect(screen.queryByLabelText('Накопление прокрутки участка 2')).toBeNull();
});
it('allows text smoothing with the scroll speed limit enabled and saves zero to disable it', () => {
  const bridge = api(); bridge.setVideo!({ ...bridge.video!()!, limitScrollToVideo: true });
  renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  const input = screen.getByLabelText('Плавность текста, мс');
  expect(input).toBeEnabled(); expect(input).toHaveValue(160);
  fireEvent.change(input, { target: { value: '300' } }); fireEvent.blur(input);
  expect(bridge.video!()!.contentSmoothingMs).toBe(300);
  fireEvent.change(input, { target: { value: '0' } }); fireEvent.blur(input);
  expect(bridge.video!()!.contentSmoothingMs).toBe(0);
  expect(bridge.video!()!.limitScrollToVideo).toBe(true);
});

it('selects anchor switching without changing the video anchors', () => {
  const bridge = api(); const anchors = structuredClone(bridge.video!()!.anchors);
  renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  const select = screen.getByLabelText('Показ контента');
  expect(select).toHaveValue('continuous');
  fireEvent.change(select, { target: { value: 'switch' } });
  expect(bridge.video!()!.contentMode).toBe('switch');
  expect(bridge.video!()!.anchors).toEqual(anchors);
  fireEvent.change(select, { target: { value: 'continuous' } });
  expect(bridge.video!()!.contentMode).toBe('continuous');
});

it('deletes a selected timeline anchor and keeps removal in the selected settings', () => {
  const bridge = api(); const video = bridge.video!()!;
  video.anchors.splice(1, 0, { id: 'middle', name: 'Middle', time: 4, selector: '#middle', hold: 0 });
  renderPanel(bridge);
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 2: Middle, 4 с' }));
  const rowDelete = screen.getByRole('button', { name: 'Удалить таймкод 2' });
  expect(rowDelete.closest('.scene-video__anchor-heading')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Удалить выбранную точку' }));
  expect(bridge.video!()!.anchors.map(a => a.time)).toEqual([0, 10]);
  expect(screen.queryByRole('button', { name: 'Якорь 2: Middle, 4 с' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Якорь 1: Начало, 0 с' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Удалить выбранную точку' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Удалить таймкод 1' })).toBeDisabled();
});

it.each([1, 3])('deletes boundary %i from its selected settings and synchronizes range controls', index => {
  const bridge = api(); const video = bridge.video!()!;
  video.anchors.splice(1, 0, { id: 'middle', name: 'Middle', time: 4, selector: '#middle', hold: 0 });
  renderPanel(bridge);
  fireEvent.click(screen.getByRole('button', { name: index === 1 ? 'Якорь 1: Начало, 0 с' : 'Якорь 3: Конец, 10 с' }));
  fireEvent.click(screen.getByRole('button', { name: `Удалить таймкод ${index}` }));
  expect(bridge.video!()!.anchors.map(a => a.time)).toEqual(index === 1 ? [0, 10] : [0, 4]);
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать видео' }));
  expect(screen.getByLabelText('Начало видео, с')).toHaveValue(0);
  expect(screen.getByLabelText('Конец видео, с')).toHaveValue(10);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('editing the last anchor preserves video end and exposes its outgoing segment', () => {
  const bridge = api(); renderPanel(bridge);
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 2: Конец, 10 с' }));
  const time = screen.getByLabelText('Таймкод 2, с');
  fireEvent.change(time, { target: { value: 6 } }); fireEvent.blur(time);
  expect(bridge.video!()!.end).toBe(10);
  expect(bridge.video!()!.duration).toBe(10);
  expect(bridge.video!()!.anchors[1].time).toBe(6);
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 2: Конец, 6 с' }));
  expect(screen.getByText('Участок до конца видео')).toBeInTheDocument();
  expect(screen.getByLabelText('Ограничение скорости участка 2')).toBeInTheDocument();
  expect(screen.getByLabelText('Сброс накопления на якоре 2')).not.toBeDisabled();
  expect(screen.getByLabelText('Конец видео: 10 с')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать видео' }));
  const end = screen.getByLabelText('Конец видео, с');
  fireEvent.change(end, { target: { value: 9 } }); fireEvent.blur(end);
  expect(bridge.video!()!.end).toBe(9);
  expect(bridge.video!()!.anchors[1].time).toBe(6);
});

it('enables independent content speed without changing anchor times and preserves its value when disabled', () => {
  const bridge = api(); const anchors = structuredClone(bridge.video!()!.anchors);
  renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  const toggle = screen.getByRole('checkbox', { name: 'Своя скорость прокрутки контента' });
  expect(toggle).not.toBeChecked(); fireEvent.click(toggle);
  const speed = screen.getByLabelText('Скорость контента, ×');
  expect(speed).toHaveValue(1);
  fireEvent.change(speed, { target: { value: '' } }); expect(bridge.video!()!.contentScrollSpeed).toBeUndefined();
  fireEvent.change(speed, { target: { value: '.5' } }); fireEvent.blur(speed);
  expect(bridge.video!()!.contentScrollSpeed).toBe(.5);
  expect(bridge.video!()!.independentContentScroll).toBe(true);
  expect(bridge.video!()!.anchors).toEqual(anchors);
  fireEvent.click(toggle);
  expect(bridge.video!()!.independentContentScroll).toBe(false);
  expect(bridge.video!()!.contentScrollSpeed).toBe(.5);
});

it('enables the waiting-content cap only with the master limiter and preserves the preference', () => {
  const bridge = api(); bridge.setVideo!({ ...bridge.video!()!, independentContentScroll: true });
  renderPanel(bridge);
  fireEvent.click(screen.getByText('Видео и прокрутка'));
  const label = 'Ограничивать скорость контента, пока видео ждёт';
  expect(screen.getByRole('checkbox', { name: label })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: label })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Включить ограничения скорости' }));
  fireEvent.click(screen.getByRole('checkbox', { name: label }));
  expect(bridge.video!()!.limitContentWhileVideoWaits).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Включить ограничения скорости' }));
  expect(screen.getByRole('checkbox', { name: label })).toBeDisabled();
  expect(bridge.video!()!.limitContentWhileVideoWaits).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Своя скорость прокрутки контента' }));
  expect(screen.queryByRole('checkbox', { name: label })).toBeNull();
  expect(bridge.video!()!.limitContentWhileVideoWaits).toBe(true);
});

it('sets shared navigation speed and switches an anchor between inherited and custom values', () => {
  const bridge = api(), video = bridge.video!()!;
  video.anchors[0].navigation = { selector: '#go', speed: 1500, freezeVideo: false };
  bridge.setVideo!(video); renderPanel(bridge);
  const shared = screen.getByLabelText('Скорость перехода к якорям, px/с');
  expect(shared).toHaveValue(1200);
  fireEvent.change(shared, { target: { value: '900' } }); fireEvent.blur(shared);
  expect(bridge.video!()!.navigationSpeed).toBe(900);
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 1: Начало, 0 с' }));
  fireEvent.click(screen.getByText('Переход по нажатию'));
  const mode = screen.getByLabelText('Скорость перехода к якорю 1');
  expect(mode).toHaveValue('custom');
  expect(screen.getByLabelText('Скорость перехода к якорю 1, px/с')).toHaveValue(1500);
  fireEvent.change(mode, { target: { value: 'global' } });
  expect(bridge.video!()!.anchors[0].navigation?.speed).toBeUndefined();
  expect(screen.queryByLabelText('Скорость перехода к якорю 1, px/с')).not.toBeInTheDocument();
  fireEvent.change(mode, { target: { value: 'custom' } });
  const custom = screen.getByLabelText('Скорость перехода к якорю 1, px/с');
  expect(custom).toHaveValue(900);
  fireEvent.change(custom, { target: { value: '1700' } }); fireEvent.blur(custom);
  expect(bridge.video!()!.anchors[0].navigation?.speed).toBe(1700);
  fireEvent.change(mode, { target: { value: 'instant' } });
  expect(bridge.video!()!.anchors[0].navigation?.speed).toBe('instant');
  expect(screen.queryByLabelText('Скорость перехода к якорю 1, px/с')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать видео' }));
  fireEvent.click(screen.getByRole('button', { name: 'Использовать общую скорость для всех якорей' }));
  expect(bridge.video!()!.anchors[0].navigation).toMatchObject({ selector: '#go', freezeVideo: false });
  expect(bridge.video!()!.anchors[0].navigation?.speed).toBeUndefined();
});

it('copies a shareable anchor URL and enables instant navigation globally', () => {
  const bridge = api(); renderPanel(bridge);
  fireEvent.change(screen.getByLabelText('Режим перехода к якорям'), { target: { value: 'instant' } });
  expect(bridge.video!()!.navigationSpeed).toBe('instant');
  expect(screen.queryByLabelText('Скорость перехода к якорям, px/с')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 1: Начало, 0 с' }));
  const writeText = vi.fn().mockResolvedValue(undefined), clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  try {
    fireEvent.click(screen.getByRole('button', { name: 'Копировать ссылку на якорь 1' }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}${window.location.pathname}${window.location.search}#video-start`);
  } finally {
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard); else Reflect.deleteProperty(navigator, 'clipboard');
  }
});

it('configures a per-anchor navigation element through the page picker with speed and frozen video', () => {
  const bridge = api(); render(<><button id="next-anchor"><span>Next anchor</span></button><ControlledPanel bridge={bridge} /></>);
  fireEvent.click(screen.getByRole('button', { name: 'Якорь 1: Начало, 0 с' }));
  fireEvent.click(screen.getAllByText('Переход по нажатию')[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать: Элемент перехода к якорю 1' }));
  expect(screen.getByLabelText('Тип выбора якоря')).toHaveValue('action');
  fireEvent.click(screen.getByText('Next anchor'));
  expect(bridge.video!()!.anchors[0].navigation).toMatchObject({ selector: '[id="next-anchor"]' });
  expect(bridge.video!()!.anchors[0].navigation?.speed).toBeUndefined();
  fireEvent.change(screen.getByLabelText('Скорость перехода к якорю 1'), { target: { value: 'custom' } });
  const speed = screen.getByLabelText('Скорость перехода к якорю 1, px/с');
  fireEvent.change(speed, { target: { value: 2500 } }); fireEvent.blur(speed);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Не перематывать видео при переходе к якорю 1' }));
  expect(bridge.video!()!.anchors[0].navigation).toMatchObject({ speed: 2500, freezeVideo: true });
  fireEvent.click(screen.getByRole('button', { name: 'Отключить переход к якорю 1' }));
  expect(bridge.video!()!.anchors[0].navigation).toBeUndefined();
});


it('replaces the source through the upload menu while keeping named anchors and scroll settings', async () => {
  vi.mocked(videoMetadata).mockResolvedValue({ duration: 4, sourceFps: 24, sourceFrameRateType: 'constant' });
  const bridge = api(), before = structuredClone(bridge.video!()!);
  before.anchors[1].selector = '#last'; before.wrapper = '#story'; before.pixelsPerSecond = 800;
  bridge.setVideo!(before);
  render(<AddVideo api={bridge} source={{ componentId: 'Example', version: 'v1', sourceFile: 'scene.json' }} onSelect={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Заменить видео' }));
  fireEvent.change(screen.getByLabelText('Ссылка на видео'), { target: { value: '/short.mp4' } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Загрузить по ссылке' })));
  expect(bridge.video!()!).toMatchObject({ src: '/short.mp4', duration: 4, end: 4, anchors: before.anchors, wrapper: '#story', pixelsPerSecond: 800 });
});
it('keeps inactive anchors editable on a gray timeline extension without seeking beyond the source', () => {
  const bridge = api(); bridge.setVideo!({ ...bridge.video!()!, duration: 4, end: 4 });
  renderPanel(bridge);
  expect(screen.getByRole('slider', { name: 'Таймкод предпросмотра видео' })).toHaveAttribute('max', '10');
  expect(screen.getByLabelText('Неактивная область после конца видео')).toHaveStyle({ left: '40%', width: '60%' });
  const mark = screen.getByRole('button', { name: /Якорь 2: Конец, 10 с/ });
  expect(mark).toHaveAttribute('data-inactive', 'true'); fireEvent.click(mark);
  expect(bridge.previewVideo).not.toHaveBeenCalled();
  const field = screen.getByLabelText('Таймкод 2, с');
  expect(field.closest('.scene-video__anchor')).toHaveAttribute('data-inactive', 'true');
  fireEvent.change(field, { target: { value: '3' } }); fireEvent.blur(field);
  expect(bridge.video!()!.anchors[1].time).toBe(3);
  expect(screen.getByRole('button', { name: /Якорь 2: Конец, 3 с/ })).toHaveAttribute('data-inactive', 'false');
});

it('uploads a reverse clip without replacing the original or its anchors', async () => {
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:reverse'), revokeObjectURL: vi.fn() });
  vi.mocked(videoMetadata).mockResolvedValue({ duration: 10 });
  vi.mocked(uploadVideo).mockResolvedValue('./media/abc.mp4');
  const bridge = api(), original = bridge.video!()!;
  render(<VideoPanel api={bridge} source={{ componentId: 'Example', version: 'v1', sourceFile: 'scene.json' }} selectedAnchorId={null} onSelectAnchor={vi.fn()} />);
  await act(async () => { fireEvent.change(screen.getByLabelText('Файл реверс-видео'), { target: { files: [new File(['video'], 'reverse.mp4')] } }); });
  expect(bridge.video!()).toMatchObject({ src: original.src, anchors: original.anchors, catchUp: true, reverseCatchUp: true,
    reverseVideo: { enabled: true, src: './media/abc.mp4', duration: 10 } });
});
it('rejects a reverse clip of a different duration before uploading it', async () => {
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:reverse'), revokeObjectURL: vi.fn() });
  vi.mocked(videoMetadata).mockResolvedValue({ duration: 5 });
  const bridge = api();
  render(<VideoPanel api={bridge} source={{ componentId: 'Example', version: 'v1', sourceFile: 'scene.json' }} selectedAnchorId={null} onSelectAnchor={vi.fn()} />);
  await act(async () => { fireEvent.change(screen.getByLabelText('Файл реверс-видео'), { target: { files: [new File(['video'], 'reverse.mp4')] } }); });
  expect(screen.getByRole('alert')).toHaveTextContent('ту же длительность');
  expect(uploadVideo).not.toHaveBeenCalled();
  expect(bridge.setVideo).not.toHaveBeenCalled();
});

it('saves the full video loading gate as an optional setting', () => {
  const bridge = api(); renderPanel(bridge);
  const option = screen.getByRole('checkbox', { name: 'Дождаться загрузки видео перед прокруткой' });
  expect(option).not.toBeChecked();
  fireEvent.click(option); expect(bridge.video!()!.waitForVideoLoad).toBe(true);
  fireEvent.click(option); expect(bridge.video!()!.waitForVideoLoad).toBe(false);
});
