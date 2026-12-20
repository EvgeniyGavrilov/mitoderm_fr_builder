import { useEffect, useRef, useState } from 'react';
import { ReverseVideoControl } from './ReverseVideoControl';
import { Film, Plus, Play, Square, Trash2 } from 'lucide-react';
import type { SceneEditorAPI } from '../sceneBridge';
import type { SceneSource } from '../objectSchema';
import { AnchorPicker } from '../anchors/AnchorPicker';
import { discoverTargets, resolvePageTarget } from '../anchors/targets';
import { isSceneSlide } from '../slidePlayback';
import { anchorHash } from './anchorNavigation';
import { createVideo, parseVideo, removeVideoAnchor, replaceVideoSource, VIDEO_ID, DEFAULT_CONTENT_SMOOTHING_MS, DEFAULT_NAVIGATION_SPEED, videoSegments, type SceneVideo } from './model';
import { uploadVideo, videoMetadata } from './media';
import './video.css';

/** Commit a complete number, allowing select-all, empty drafts and decimal entry. */
function Numeric({ label, value, min = 0, max = 86400, onChange }: { label: string; value: number; min?: number; max?: number; onChange(value: number): void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => { const next = Number(draft); if (draft.trim() && Number.isFinite(next) && next >= min && next <= max) onChange(next); else setDraft(String(value)); };
  return <label>{label}<input type="number" aria-label={label} min={min} max={max} step="any" value={draft} onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>;
}

function SmoothingControl({ value, onChange }: { value: number; onChange(value: number): void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => { if (draft !== value) onChange(draft); };
  return <div className="scene-video__smoothing">
    <label>Плавность перемотки<input type="range" aria-label="Плавность перемотки" min={0} max={2000} step={10} value={draft} onChange={event => setDraft(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} /></label>
    <Numeric label="Сглаживание, мс" value={draft} max={2000} onChange={next => { setDraft(next); onChange(next); }} />
    <small>0 — без сглаживания. Чем больше значение, тем мягче видео догоняет скролл. За указанное время проходит примерно 95% пути до нужного кадра. Для начала попробуйте 200–400 мс.</small>
  </div>;
}

export function AddVideo({ api, source, onSelect }: { api?: SceneEditorAPI; source?: SceneSource; onSelect(id: string): void }) {
  const [open, setOpen] = useState(false), [url, setURL] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const controller = useRef<AbortController>();
  useEffect(() => {
    setBusy(false); setError('');
    return () => { controller.current?.abort(); controller.current = undefined; };
  }, [api, source?.componentId, source?.version, source?.sourceFile]);
  if (!api?.setVideo || !source) return null;
  async function add(file?: File) {
    if (busy || !source) return;
    controller.current?.abort();
    const abort = new AbortController(); controller.current = abort; setBusy(true); setError('');
    const relevant = () => controller.current === abort && !abort.signal.aborted;
    const initial = api?.video?.();
    const unsubscribe = api?.onObjectsChange?.(() => {
      const current = api.video?.();
      if (current?.src !== initial?.src || current?.duration !== initial?.duration || current?.enabled !== initial?.enabled) {
        if (relevant()) setBusy(false);
        abort.abort();
      }
    });
    if (unsubscribe) abort.signal.addEventListener('abort', unsubscribe, { once: true });
    let temporary = '';
    try {
      if (file && (!/\.(mp4|webm)$/i.test(file.name) || file.size > 200 * 1024 * 1024)) throw new Error('Выберите MP4 или WebM до 200 МБ.');
      const src = file ? (temporary = URL.createObjectURL(file)) : url.trim();
      if (!file && !/^(https?:\/\/|\/(?!\/))/.test(src)) throw new Error('Укажите HTTPS-ссылку или путь от корня сайта.');
      const metadata = await videoMetadata(src, abort.signal, file);
      if (!relevant()) return;
      const saved = file ? await uploadVideo(file, source, abort.signal) : src;
      if (!relevant()) return;
      const previous = api?.video?.();
      const next = previous ? replaceVideoSource(previous, saved, metadata.duration, metadata) : parseVideo(createVideo(saved, file?.name.slice(0, 120) || 'Фоновое видео', metadata.duration, metadata));
      unsubscribe?.();
      api?.setVideoSource?.(source); api?.setVideo?.(next);
      onSelect(VIDEO_ID); setOpen(false);
    } catch (reason) { if (relevant()) setError(reason instanceof Error ? reason.message : String(reason)); }
    finally {
      unsubscribe?.(); if (unsubscribe) abort.signal.removeEventListener('abort', unsubscribe);
      if (temporary) URL.revokeObjectURL(temporary);
      if (relevant()) { controller.current = undefined; setBusy(false); }
    }
  }
  return <div className="scene-video__add">
    <button type="button" aria-expanded={open} onClick={() => { if (open) { controller.current?.abort(); controller.current = undefined; setBusy(false); } setOpen(!open); }}><Film size={15} />{api.video?.() ? 'Заменить видео' : 'Добавить видео'}</button>
    {open && <div><small>MP4 / WebM, до 200 МБ. Файл сохраняется в папке media компонента. При замене якоря и настройки сохраняются. Точки за концом нового видео станут неактивными.</small>
      <label>Файл видео<input aria-label="Файл видео" type="file" accept="video/mp4,video/webm,.mp4,.webm" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void add(file); }} /></label>
      <label>Ссылка на видео<input aria-label="Ссылка на видео" value={url} disabled={busy} onChange={e => setURL(e.target.value)} /></label>
      <button type="button" disabled={busy || !url.trim()} onClick={() => void add()}>Загрузить по ссылке</button>
      {busy && <p role="status">Читаем и сохраняем видео…</p>}{error && <p role="alert">{error}</p>}
    </div>}
  </div>;
}

export function VideoPanel({ api, source, selectedAnchorId, onSelectAnchor }: { api: SceneEditorAPI; source?: SceneSource; selectedAnchorId: string | null; onSelectAnchor(id: string): void }) {
  const [video, setVideo] = useState(() => api.video!()!);
  const [status, setStatus] = useState(() => api.videoStatus?.()), [error, setError] = useState('');
  const selected = selectedAnchorId;
  const [picking, setPicking] = useState<string | null>(null);
  const [targets, setTargets] = useState<ReturnType<typeof discoverTargets>>([]);
  const anchorElements = useRef(new Map<string, HTMLElement>());
  const revealAnchor = useRef(false), previousSelected = useRef(selected);
  const selectAnchor = (id: string) => { revealAnchor.current = true; onSelectAnchor(id); };
  useEffect(() => {
    const changed = previousSelected.current !== selected;
    previousSelected.current = selected;
    if ((!revealAnchor.current && !changed) || !selected) return;
    revealAnchor.current = false;
    const element = anchorElements.current.get(selected);
    const content = element?.closest<HTMLElement>('.scene-editor__content');
    if (element && content) {
      const inset = content.querySelector('.scene-video__timeline')?.getBoundingClientRect().height ?? 0;
      content.scrollTop += element.getBoundingClientRect().top - content.getBoundingClientRect().top - inset - 12;
    }
  }, [selected, video.anchors.length]);
  useEffect(() => api.onObjectsChange?.(() => { const next = api.video?.(); if (next) setVideo(next); }), [api]);
  useEffect(() => api.onVideoStatus?.(() => {
    const next = api.videoStatus?.();
    setStatus(previous => next?.error === previous?.error && next?.warning === previous?.warning && Math.round(next?.renderFps ?? 0) === Math.round(previous?.renderFps ?? 0) && next?.renderFpsLimit === previous?.renderFpsLimit ? previous : next);
  }), [api]);
  useEffect(() => () => api.previewVideo?.(null), [api]);
  function change(patch: Partial<SceneVideo>) {
    try { const next = parseVideo({ ...video, ...patch }); api.setVideo?.(next); setVideo(next); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
  }
  function removeAnchor(id: string) {
    try {
      const index = video.anchors.findIndex(anchor => anchor.id === id);
      const next = removeVideoAnchor(video, id);
      api.setVideo?.(next); setVideo(next); setError('');
      if (selected === id) selectAnchor(next.anchors[Math.max(0, index - 1)].id);
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
  }
  const removalHint = video.anchors.length <= 2 ? 'Для пути нужны минимум две точки: начало и конец.' : 'Удалить точку. Длительность и диапазон видео сохранятся.';
  const segments = videoSegments(video), total = segments.reduce((sum, segment) => sum + segment.distance, 0);
  const selectedAnchor = video.anchors.find(anchor => anchor.id === selected);
  let selectedIsScene = false;
  if (selectedAnchor?.selector) try { selectedIsScene = isSceneSlide(resolvePageTarget(selectedAnchor.selector)); } catch { /* Незавершённый селектор не считается сценой. */ }
  function navigation(id: string, patch: Partial<NonNullable<SceneVideo['anchors'][number]['navigation']>>) {
    change({ anchors: video.anchors.map(a => a.id === id ? { ...a, navigation: { selector: '', freezeVideo: false, ...a.navigation, ...patch } } : a) });
  }
  function selector(id: string, value: string) {
    if (id.startsWith('navigation:')) { navigation(id.slice('navigation:'.length), { selector: value }); return; }
    change(id === 'wrapper' ? { wrapper: value } : id === 'scrollContainer' ? { scrollContainer: value } : { anchors: video.anchors.map(a => a.id === id ? { ...a, selector: value } : a) });
  }
  function selectorField(id: string, title: string, value: string) {
    return <div className="scene-video__selector"><label>{title}<input list="scene-video-targets" aria-label={title} value={value} placeholder={id === 'scrollContainer' ? 'Автоматически · или #scroll-container' : id === 'wrapper' ? 'Необязательно · #video-story' : '#section-id'} onChange={e => selector(id, e.target.value)} /></label><button type="button" onClick={() => setPicking(id)} aria-label={`Выбрать: ${title}`}>Выбрать на странице</button></div>;
  }
  return <><div className="scene-video" style={picking ? { display: 'none' } : undefined}>
    <VideoTimeline api={api} video={video} selected={selected} onSelect={selectAnchor} onRemove={removeAnchor} removalHint={removalHint} onAdd={time => {
      const anchor = { id: `video-${crypto.randomUUID()}`, name: 'Новая точка', time, selector: '', hold: 0 };
      change({ anchors: [...video.anchors, anchor].sort((a, b) => a.time - b.time) }); api.previewVideo?.(time); selectAnchor(anchor.id);
    }} />
    <label className="scene-video__preload"><input type="checkbox" checked={video.waitForVideoLoad ?? false} onChange={e => change({ waitForVideoLoad: e.target.checked })} /> Дождаться загрузки видео перед прокруткой</label>
    <small>Скачивает основной и включённый реверс-ролик целиком. Во время загрузки показан лоадер, прокрутка заблокирована.</small>
    <ReverseVideoControl api={api} source={source} video={video} change={change} />
    {error && <p role="alert">{error}</p>}
    {status?.error && <p role="alert">{status.error}</p>}{status?.warning && <p role="status">{status.warning}</p>}
    {!selected && <section className="scene-video__settings"><h3>{video.autoplay ? 'Видео и секции' : 'Видео и прокрутка'}</h3><div className="scene-video__settings-body">
      <label>Название видео<input aria-label="Название видео" value={video.name} onChange={e => change({ name: e.target.value })} /></label>
      <label><input type="checkbox" checked={video.enabled} onChange={e => change({ enabled: e.target.checked })} /> Показывать видео вместо 3D</label>
      <small>Объекты 3D сохранены. Снимите галочку или удалите видео, чтобы вернуться к ним.</small>
      <label><input type="checkbox" checked={video.autoplay ?? false} onChange={e => change({ autoplay: e.target.checked })} /> Автовоспроизведение видео</label>
      <small>Видео запускается без звука. Компоненты из якорей показываются внутри плеера по таймкоду. Прокрутка страницы не меняет прогресс. В конце остаётся последний кадр.</small>
      <label><input type="checkbox" checked={video.loop ?? false} onChange={e => change({ loop: e.target.checked })} /> Повторять видео</label>
      <label><input type="checkbox" checked={video.useWebGL ?? true} onChange={e => change({ useWebGL: e.target.checked })} /> Использовать WebGL</label>
      <small>Выключите, чтобы проигрывать ролик как обычное HTML-видео. Якоря и режим воспроизведения сохраняются.</small>
      {!video.autoplay && <>
        <label><input type="checkbox" checked={video.catchUp ?? false} onChange={e => change({ catchUp: e.target.checked })} /> Догоняющее воспроизведение</label>
        {video.catchUp && <>
          <Numeric label="Максимальная скорость догоняния, ×" value={video.catchUpRate ?? 1} min={0.1} max={10} onChange={catchUpRate => change({ catchUpRate })} />
          <label><input type="checkbox" checked={video.resetOnAnchor ?? false} onChange={e => change({ resetOnAnchor: e.target.checked })} /> Сбрасывать видео на якоре</label>
          <small>Видео играет с ограниченной скоростью, а не ищет кадр для каждого пикселя скролла. При сбросе на якоре текущее время сразу становится таймкодом якоря.</small>
          <label><input type="checkbox" checked={video.reverseCatchUp ?? false} onChange={e => change({ reverseCatchUp: e.target.checked })} /> Обратное догоняющее воспроизведение</label>
          <small>При прокрутке назад видео догоняет нужный таймкод от текущего кадра, без сброса на пройденных якорях. Используется та же максимальная скорость догоняния; сброс при движении вперёд сохраняется.</small>
        </>}
      </>}
      <label>Частота рендера<select aria-label="Частота рендера" value={video.renderFpsMode ?? 'video'} onChange={event => {
        const renderFpsMode = event.target.value as SceneVideo['renderFpsMode'];
        change({ renderFpsMode, ...(renderFpsMode === 'custom' && video.customFps === undefined ? { customFps: video.sourceFps ?? 24 } : {}) });
      }}><option value="video">По видео{video.sourceFps ? ` (${video.sourceFps} fps)` : ''}</option><option value="custom">Точное значение</option><option value="adaptive">Адаптивная</option></select></label>
      {(video.renderFpsMode ?? 'video') === 'custom' && <Numeric label="FPS рендера" value={video.customFps ?? video.sourceFps ?? 24} min={1} max={240} onChange={customFps => change({ customFps })} />}
      <small>Настройка ограничивает только рендер. Скорость видео и таймкоды якорей не меняются. Значения выше FPS источника не создают новые кадры.{video.sourceFps ? ` Источник: ${video.sourceFps} fps.` : ' FPS источника не определён.'}{status?.renderFps ? ` Рендер: ${status.renderFps.toFixed(1)} fps.` : ''}{video.renderFpsMode === 'adaptive' && status?.renderFpsLimit ? ` Лимит: ${status.renderFpsLimit.toFixed(1)} fps.` : ''}</small>
      <label>Заполнение холста<select aria-label="Заполнение холста" value={video.fit} onChange={e => change({ fit: e.target.value as SceneVideo['fit'] })}><option value="cover">Заполнить — обрезать края</option><option value="contain">Вписать — показать целиком</option></select></label>
      <small>Длительность файла: {video.duration.toFixed(3)} с · без звука</small>
      <div className="scene-video__row">
        <Numeric label="Начало видео, с" value={video.start} max={Math.min(video.end - .001, video.anchors[1].time - .001)} onChange={start => change({ start, anchors: video.anchors.map((a, i) => i === 0 ? { ...a, time: start } : a) })} />
        <Numeric label="Конец видео, с" value={video.end} min={video.start + .001} max={video.duration} onChange={end => change({ end })} />
      </div>
      <p>{video.autoplay ? 'Назначьте компоненты якорям на шкале. Они появятся в области плеера в нужные моменты видео.' : 'Отмечайте якоря на шкале и выбирайте компонент для каждого отрезка ниже. Его зона прокрутки получит рассчитанную высоту, а контент — окно высотой не более одного экрана. Длинный контент прокручивается вместе с видео.'}</p>
      {!video.autoplay && <>
      <label>CSS-класс фонового слоя<input aria-label="CSS-класс фонового слоя" value={video.backdropClass ?? ''} placeholder="product-video-background" onChange={event => change({ backdropClass: event.target.value })} /></label>
      <label><input type="checkbox" checked={video.backdropExtendToTop ?? false} onChange={event => change({ backdropExtendToTop: event.target.checked })} /> Показывать фон до первого якоря</label>
      <label><input type="checkbox" checked={video.stickyExit ?? false} onChange={event => change({ stickyExit: event.target.checked })} /> Уходить вместе с последней секцией (sticky)</label>
      <small>Включено — фон уходит вверх вместе с последней секцией. Выключено — фон закреплён и обрезается по границе участка. Настройка независима от ограничения скорости.</small>
      {selectorField('scrollContainer', 'Контейнер общей прокрутки', video.scrollContainer ?? '')}
      <div className="scene-video__row"><button type="button" onClick={() => change({ scrollContainer: 'html' })}>Вся страница</button><button type="button" onClick={() => change({ scrollContainer: '' })}>Определять автоматически</button></div>
      <small>Укажите общий блок секций, например #root, или сам прокручиваемый контейнер. Для обычной обёртки источник скролла определяется автоматически — менять overflow не нужно. Пустое поле — автоматический поиск; html — прокрутка страницы.</small>
      {selectorField('wrapper', 'Обёртка видео и секций', video.wrapper)}
      <small>Обёртка истории необязательна и задаёт область видео, а не источник прокрутки. Секции могут находиться внутри разных обёрток компонентов. Фоновый слой создаётся автоматически; canvas не занимает отдельное место перед секциями.</small>
      </>}
      <button type="button" onClick={() => setTargets(discoverTargets())}>Найти секции на странице</button>
      <datalist id="scene-video-targets">{targets.map(t => <option key={t.selector} value={t.selector}>{t.name}</option>)}</datalist>
      {!video.autoplay && <>
      <Numeric label="Пикселей прокрутки на секунду видео" value={video.pixelsPerSecond} min={1} max={10000} onChange={pixelsPerSecond => change({ pixelsPerSecond })} />
      <label>Переход к якорям<select aria-label="Режим перехода к якорям" value={video.navigationSpeed === 'instant' ? 'instant' : 'smooth'} onChange={event => change({ navigationSpeed: event.target.value === 'instant' ? 'instant' : DEFAULT_NAVIGATION_SPEED })}><option value="smooth">Плавный</option><option value="instant">Мгновенный</option></select></label>
      {video.navigationSpeed !== 'instant' && <Numeric label="Скорость перехода к якорям, px/с" value={video.navigationSpeed ?? DEFAULT_NAVIGATION_SPEED} min={100} max={20000} onChange={navigationSpeed => change({ navigationSpeed })} />}
      <small>Общий режим перехода по настроенным кнопкам и ссылкам. Не изменяет обычный скролл. В настройках якоря можно задать собственную скорость или мгновенный переход.</small>
      <button type="button" disabled={!video.anchors.some(anchor => anchor.navigation?.speed !== undefined)} onClick={() => change({ anchors: video.anchors.map(anchor => anchor.navigation ? { ...anchor, navigation: { ...anchor.navigation, speed: undefined } } : anchor) })}>Использовать общую скорость для всех якорей</button>
      <label><input type="checkbox" checked={video.limitScrollToVideo ?? false} onChange={event => change({ limitScrollToVideo: event.target.checked })} /> Включить ограничения скорости</label>
      {video.limitScrollToVideo && <Numeric label="Максимальная скорость видео, ×" value={video.maxScrollVideoRate ?? 1} min={.1} max={100} onChange={maxScrollVideoRate => change({ maxScrollVideoRate })} />}
      {!video.limitScrollToVideo && <small>Ограничения выключены для всех участков. Настройки сохраняются.</small>}
      <small>Лимит 2× позволяет пройти до двух секунд видео за секунду — вперёд и назад. Можно задать дробное значение от 0.1× до 100×. Вне участка прокрутка обычная.</small>
      {video.limitScrollToVideo && <>
        <label><input type="checkbox" checked={video.accumulateScroll ?? true} onChange={event => change({ accumulateScroll: event.target.checked })} /> Накапливать прокрутку</label>
        <Numeric label="Замедление хвоста, коэффициент" value={video.scrollTailFactor ?? 0} min={0} max={1} onChange={scrollTailFactor => change({ scrollTailFactor })} />
        <small>От 0 до 1: 0 — прежняя остановка, большее значение — более длинное замедление относительно накопленной прокрутки. Действует на участках с накоплением.</small>
        <small>Включено — быстрые жесты догоняются постепенно. Выключено — лишнее движение отбрасывается после каждого кадра, без дальнейшего догоняния. В начале и конце диапазона видео очередь всегда сбрасывается; дальше можно скроллить новым движением.</small>
      </>}
      <fieldset disabled={video.limitScrollToVideo} style={{ border: 0, padding: 0, margin: 0 }}><SmoothingControl value={video.smoothingMs ?? 0} onChange={smoothingMs => change({ smoothingMs })} /></fieldset>
      </>}
      <label>Показ контента<select value={video.contentMode ?? 'continuous'} onChange={event => change({ contentMode: event.target.value as SceneVideo['contentMode'] })}>
        <option value="continuous">Непрерывный поток</option>
        <option value="switch">Смена по якорям</option>
      </select></label>
      <small>{video.contentMode === 'switch' ? 'Текст прокручивается в закреплённом окне. На следующем якоре предыдущий блок скрывается и появляется новый.' : 'Блоки плавно идут друг за другом, как при обычной прокрутке.'}</small>
      <Numeric label="Плавность текста, мс" value={video.contentSmoothingMs ?? DEFAULT_CONTENT_SMOOTHING_MS} max={2000} onChange={contentSmoothingMs => change({ contentSmoothingMs })} />
      <small>Смягчает движение текста, включая последний блок. 0 — без сглаживания. Работает независимо от ограничения скорости видео.</small>
      {!video.autoplay && <>
      <label><input type="checkbox" checked={video.independentContentScroll ?? false} onChange={event => change({ independentContentScroll: event.target.checked })} /> Своя скорость прокрутки контента</label>
      {video.independentContentScroll && <>
        <Numeric label="Скорость контента, ×" value={video.contentScrollSpeed ?? 1} min={.1} max={10} onChange={contentScrollSpeed => change({ contentScrollSpeed })} />
        <small>1× — пиксель текста на пиксель прокрутки страницы; 0.5× — вдвое медленнее. Видео и текст идут каждый в своём темпе. Закончивший раньше ждёт второй; высота участка рассчитывается автоматически. Видео во время ожидания стоит на конечном кадре участка.</small>
        <label><input type="checkbox" checked={video.limitContentWhileVideoWaits ?? false} disabled={!video.limitScrollToVideo} onChange={event => change({ limitContentWhileVideoWaits: event.target.checked })} /> Ограничивать скорость контента, пока видео ждёт</label>
        <small>{video.limitScrollToVideo ? 'Сохраняет лимит участка, когда видео уже остановилось, а текст ещё прокручивается. Учитывает свой лимит якоря и вариант «Без ограничения».' : 'Для этой опции включите «Ограничения скорости». Сохранённое значение не сбрасывается.'}</small>
        {video.contentMode !== 'switch' && <small>В непрерывном потоке после завершения видео и текста остаётся один экран прокрутки для плавного перехода к следующему блоку.</small>}
      </>}
      {video.limitScrollToVideo && <small>При ограничении скорости дополнительное сглаживание отключено, чтобы видео не ускорялось при догонянии.</small>}
      <label><input type="checkbox" checked={video.useScrollSpeed} onChange={e => change({ useScrollSpeed: e.target.checked })} /> Расчёт по скорости скролла</label>
      <small>Скорость = изменение таймкода / прошедшее время. Быстрый скролл ускоряет видео; обратный — перематывает назад. Привязка к якорям сохраняется. Предел скорости задаётся галочкой и числовым лимитом выше.</small>
      <p>{video.independentContentScroll ? 'Путь видео без ожидания контента' : 'Расстояние пути'}: <strong>{Math.round(total)} px</strong>. Последний участок продолжается до конца видео; после него остаётся высота окна для выхода контента.</p>
      </>}
    </div></section>}
    <div className="scene-video__anchors">
      {video.anchors.map((a, i) => a.id === selected ? <section className="scene-video__anchor" aria-label={`Якорь ${i + 1}: ${a.name}`} data-inactive={a.time > video.end} key={a.id} ref={element => { if (element) anchorElements.current.set(a.id, element); else anchorElements.current.delete(a.id); }}>
        <div className="scene-video__anchor-heading"><span>{i + 1} · {a.name}</span><small>{a.time} с{segments[i] ? ` → ${segments[i].end.time} с · ${Math.round(segments[i].distance)} px` : a.time > video.end ? ' · неактивен — за концом видео' : ' · конец'}</small><button type="button" className="scene-video__delete" aria-label={`Удалить таймкод ${i + 1}`} title={removalHint} disabled={video.anchors.length <= 2} onClick={() => removeAnchor(a.id)}><Trash2 size={14} /></button></div>
        <div className="scene-video__anchor-body">
        {a.time > video.end && <small>Якорь сохранён, но не участвует в прокрутке: видео заканчивается на {video.end} с. Измените таймкод или замените видео на более длинное.</small>}
        <div className="scene-video__row"><strong>{i === 0 ? 'Начало' : `Точка ${i + 1}`}</strong><small>{Math.round(segments[i]?.offset ?? total)} px от начала</small>
        </div>
        <label>Имя точки<input aria-label={`Имя точки видео ${i + 1}`} value={a.name} onChange={e => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, name: e.target.value } : item) })} /></label>
        <div className="scene-video__row"><small>Ссылка: #{anchorHash(a)}</small><button type="button" aria-label={`Копировать ссылку на якорь ${i + 1}`} onClick={() => { const url = new URL(window.location.href); url.hash = encodeURIComponent(anchorHash(a)); void navigator.clipboard?.writeText(url.toString()).catch(() => {}); }}>Копировать ссылку</button></div>
        <Numeric label={`Таймкод ${i + 1}, с`} value={a.time} min={i ? video.anchors[i - 1].time + .001 : 0} max={i < video.anchors.length - 1 ? video.anchors[i + 1].time - .001 : 86400} onChange={time => change({ ...(i === 0 && time < video.end ? { start: time } : {}), anchors: video.anchors.map(item => item.id === a.id ? { ...item, time } : item) })} />
        <Numeric label={`Z-index секции ${i + 1}`} value={a.zIndex ?? 0} min={-1000} max={1000} onChange={zIndex => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, zIndex } : item) })} />
        <small>Видео — слой −1; секция по умолчанию — 0, поверх видео. Индекс действует внутри контекста наложения её родителя.</small>
        {selectorField(a.id, `Секция видео ${i + 1}`, a.selector)}
        {selectedIsScene && <><label><input type="checkbox" aria-label={`Автовоспроизведение сцены ${i + 1}`} checked={a.autoplay ?? false} onChange={event => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, autoplay: event.target.checked } : item) })} /> Автовоспроизведение</label><small>При появлении этого слайда его сцена запускает видео и показ компонентов по якорям. По умолчанию — один раз; повтор включается в настройках видео. При уходе со слайда воспроизведение останавливается.</small></>}
        <details><summary>Переход по нажатию</summary><div className="scene-video__anchor-body">
          {selectorField(`navigation:${a.id}`, `Элемент перехода к якорю ${i + 1}`, a.navigation?.selector ?? '')}
          <small>Нажатие выбранного элемента прокрутит страницу к этому якорю. Пустой селектор отключает переход. Ручная прокрутка прерывает его.</small>
          {a.navigation && <>
            <label>Скорость перехода<select aria-label={`Скорость перехода к якорю ${i + 1}`} value={a.navigation.speed === undefined ? 'global' : a.navigation.speed === 'instant' ? 'instant' : 'custom'} onChange={event => navigation(a.id, { speed: event.target.value === 'global' ? undefined : event.target.value === 'instant' ? 'instant' : typeof a.navigation!.speed === 'number' ? a.navigation!.speed : typeof video.navigationSpeed === 'number' ? video.navigationSpeed : DEFAULT_NAVIGATION_SPEED })}>
              <option value="global">Общая — {video.navigationSpeed === 'instant' ? 'мгновенно' : `${video.navigationSpeed ?? DEFAULT_NAVIGATION_SPEED} px/с`}</option><option value="custom">Своя скорость</option><option value="instant">Мгновенно</option>
            </select></label>
            {typeof a.navigation.speed === 'number' ? <Numeric label={`Скорость перехода к якорю ${i + 1}, px/с`} value={a.navigation.speed} min={100} max={20000} onChange={speed => navigation(a.id, { speed })} /> : a.navigation.speed === 'instant' ? <small>Переход выполняется мгновенно.</small> : <small>Якорь использует общий режим из раздела «Видео и прокрутка».</small>}
            <label><input type="checkbox" aria-label={`Не перематывать видео при переходе к якорю ${i + 1}`} checked={a.navigation.freezeVideo} onChange={event => navigation(a.id, { freezeVideo: event.target.checked })} /> Не перематывать видео во время перехода</label>
            <small>Видео остаётся на текущем кадре; после прибытия показывается кадр якоря. Скорость перехода заменяет обычные ограничения скролла на время перехода.</small>
            <button type="button" aria-label={`Отключить переход к якорю ${i + 1}`} onClick={() => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, navigation: undefined } : item) })}>Отключить переход</button>
          </>}
        </div></details>
        <label><input type="checkbox" aria-label={`Сброс накопления на якоре ${i + 1}`} checked={a.time === video.end || (a.resetScrollOnEnter ?? false)} disabled={a.time === video.end} onChange={event => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, resetScrollOnEnter: event.target.checked } : item) })} /> Сбрасывать накопление на этом якоре</label>
        <small>{a.time === video.end ? 'В конце видео сброс обязателен: очередь не переносится на следующие блоки.' : 'При пересечении якоря в любом направлении очередь останавливается на нём. Дальше — с нового ввода прокрутки.'}</small>
        {segments[i] && <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>{segments[i].end.time === video.end ? 'Участок до конца видео' : `Участок до следующего якоря: ${segments[i].end.name}`}</legend>
          <label>Ограничение скорости<select aria-label={`Ограничение скорости участка ${i + 1}`} value={a.maxScrollVideoRate === undefined ? 'global' : a.maxScrollVideoRate === null ? 'unlimited' : 'custom'} onChange={event => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, maxScrollVideoRate: event.target.value === 'global' ? undefined : event.target.value === 'unlimited' ? null : video.maxScrollVideoRate ?? 1 } : item) })}>
            <option value="global">Общий лимит — {video.maxScrollVideoRate ?? 1}×</option>
            <option value="custom">Свой лимит</option>
            <option value="unlimited">Без ограничения</option>
          </select></label>
          {typeof a.maxScrollVideoRate === 'number' && <Numeric label={`Максимальная скорость участка ${i + 1}, ×`} value={a.maxScrollVideoRate} min={.1} max={100} onChange={maxScrollVideoRate => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, maxScrollVideoRate } : item) })} />}
          <label>Накопление прокрутки<select aria-label={`Накопление прокрутки участка ${i + 1}`} value={a.accumulateScroll === undefined ? 'global' : a.accumulateScroll ? 'on' : 'off'} onChange={event => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, accumulateScroll: event.target.value === 'global' ? undefined : event.target.value === 'on' } : item) })}>
            <option value="global">Общая настройка — {(video.accumulateScroll ?? true) ? 'включено' : 'выключено'}</option>
            <option value="on">Включено</option><option value="off">Выключено</option>
          </select></label>
          <small>{!video.limitScrollToVideo ? 'Сейчас не применяется: включите ограничения скорости в разделе «Видео и прокрутка».' : 'Действует на этом участке в обоих направлениях.'}</small>
        </fieldset>}
        {segments[i] && <small>{video.independentContentScroll ? 'Прокрутка видео без ожидания контента' : 'Прокрутка участка'}: {Math.round(segments[i].distance)} px · от {a.time} до {segments[i].end.time} с.</small>}
      </div></section> : null)}
    </div>

  </div>{picking && <AnchorPicker anchors={video.anchors} initialMode={picking.startsWith('navigation:') ? 'action' : 'auto'} onCancel={() => setPicking(null)} onChoose={target => { selector(picking, target.selector); setPicking(null); }} />}</>;
}

/** Keep playback ticks local: the section forms do not rerender on every video frame. */
function VideoTimeline({ api, video, selected, onSelect, onAdd, onRemove, removalHint }: {
  api: SceneEditorAPI; video: SceneVideo; selected: string | null;
  onSelect(id: string): void; onAdd(time: number): void;
  onRemove(id: string): void; removalHint: string;
}) {
  const [status, setStatus] = useState(() => api.videoStatus?.());
  const [position, setPosition] = useState<number | null>(null);
  const previousAnchorCount = useRef(video.anchors.length);
  useEffect(() => {
    if (video.anchors.length < previousAnchorCount.current) setPosition(null);
    previousAnchorCount.current = video.anchors.length;
  }, [video.anchors.length]);
  useEffect(() => api.onVideoStatus?.(() => { setStatus(api.videoStatus?.()); setPosition(null); }), [api]);
  const time = Math.max(video.start, Math.min(video.end, position ?? status?.target ?? video.start));
  const timelineEnd = Math.max(video.end, video.anchors.at(-1)!.time);
  const percentAt = (value: number) => (value - video.start) / (timelineEnd - video.start) * 100;
  const progress = percentAt(time), availablePercent = percentAt(video.end);
  const seek = (value: number) => { const clamped = Math.max(video.start, Math.min(video.end, value)); setPosition(clamped); api.previewVideo?.(clamped); };
  return <div className="scene-v2__sticky scene-video__timeline" aria-label="Время и якоря видео">
    <div className="scene-editor__transport scene-v2__transport" role="group" aria-label="Предпросмотр видео">
      <button type="button" className="scene-v2__transport-icon scene-v2__play" aria-label="Проиграть видео" title="Проиграть видео" aria-pressed={status?.playing ?? false} onClick={() => { setPosition(null); void api.playVideo?.(); }}><Play size={16} /></button>
      <button type="button" className="scene-v2__transport-icon scene-v2__stop" aria-label="Остановить предпросмотр видео" title={video.autoplay ? 'Вернуться к воспроизведению' : 'Вернуться к скроллу'} onClick={() => { setPosition(null); api.previewVideo?.(null); }}><Square size={14} /></button>
      <button type="button" className="scene-v2__transport-icon scene-v2__add-frame" aria-label="Добавить якорь в текущем таймкоде" title="Добавить якорь в текущем таймкоде" disabled={video.anchors.length >= 100 || video.anchors.some(a => Math.abs(a.time - time) < .001)} onClick={() => onAdd(time)}><Plus size={16} /></button>
      <button type="button" className="scene-v2__transport-icon scene-video__delete" aria-label="Удалить выбранную точку" title={selected ? removalHint : 'Выберите точку на шкале'} disabled={!selected || video.anchors.length <= 2} onClick={() => { if (selected) onRemove(selected); }}><Trash2 size={14} /></button>
      <span className="scene-v2__progress-slider">
        <input type="range" aria-label="Таймкод предпросмотра видео" aria-valuetext={`${time.toFixed(3)} с`} min={video.start} max={timelineEnd} step={.001} value={time} onChange={e => seek(Number(e.target.value))} />
        {timelineEnd > video.end && <span className="scene-video__inactive-range" aria-label="Неактивная область после конца видео" style={{ left: `${availablePercent}%`, width: `${100 - availablePercent}%` }} />}
        <span className="scene-v2__frame-marks" role="group" aria-label="Якоря на шкале видео">
          {video.anchors.map((anchor, i) => <button type="button" key={anchor.id} className="scene-v2__frame-mark" data-inactive={anchor.time > video.end} style={{ left: `${percentAt(anchor.time)}%` }} aria-label={`Якорь ${i + 1}: ${anchor.name}, ${anchor.time} с${anchor.time > video.end ? ' · неактивен' : ''}`} aria-pressed={selected === anchor.id} title={`${anchor.name} · ${anchor.time} с${anchor.time > video.end ? ' · Неактивен: за концом видео' : ''}`} onClick={() => { if (anchor.time <= video.end) seek(anchor.time); onSelect(anchor.id); }}><span className="scene-v2__frame-tick" /><span className="scene-v2__frame-value" style={{ transform: anchor.time === timelineEnd ? 'translateX(-50%)' : anchor.time === video.start ? 'translateX(50%)' : 'none' }}>{Number(anchor.time.toFixed(2))}</span></button>)}
          {!video.anchors.some(anchor => anchor.time === video.end) && <span className="scene-v2__frame-mark" style={{ left: `${availablePercent}%`, pointerEvents: 'none' }} aria-label={`Конец видео: ${video.end} с`}><span className="scene-v2__frame-tick" /><span className="scene-v2__frame-value" style={{ transform: video.end === timelineEnd ? 'translateX(-50%)' : 'none' }}>{Number(video.end.toFixed(2))}</span></span>}
        </span>
        <output className="scene-v2__progress-thumb-label" aria-hidden="true" style={{ left: `${progress}%`, transform: `translateX(-${progress}%)` }}>{Number(time.toFixed(2))}</output>
      </span>
      <span className="scene-video__duration">{Number(video.end.toFixed(2))} с</span>
    </div>
    <small>{video.autoplay ? 'Видеоплеер · секции по таймкоду' : status?.preview ? 'Предпросмотр · Stop возвращает управление скроллу' : 'Управление скроллом'}{!video.autoplay && video.useScrollSpeed ? ` · ${(status?.rate ?? 0).toFixed(2)}×` : ''}</small>
    <Numeric label="Точный таймкод предпросмотра, с" value={time} min={video.start} max={video.end} onChange={seek} />
    <small>{removalHint}</small>
    {timelineEnd > video.end && <small>Серая область — за концом видео ({video.end} с). Её якоря сохранены и доступны для редактирования, но не воспроизводятся.</small>}
  </div>;
}
