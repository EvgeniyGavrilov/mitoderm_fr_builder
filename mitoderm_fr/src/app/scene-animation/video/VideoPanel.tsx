import { useEffect, useRef, useState } from 'react';
import { Film, Plus, Play, Square, Trash2 } from 'lucide-react';
import type { SceneEditorAPI } from '../sceneBridge';
import type { SceneSource } from '../objectSchema';
import { AnchorPicker } from '../anchors/AnchorPicker';
import { discoverTargets } from '../anchors/targets';
import { createVideo, parseVideo, VIDEO_ID, DEFAULT_CONTENT_SMOOTHING_MS, videoSegments, type SceneVideo } from './model';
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
  useEffect(() => () => controller.current?.abort(), []);
  if (!api?.setVideo || !source) return null;
  async function add(file?: File) {
    if (busy || !source) return;
    const abort = new AbortController(); controller.current = abort; setBusy(true); setError('');
    let temporary = '';
    try {
      if (file && (!/\.(mp4|webm)$/i.test(file.name) || file.size > 200 * 1024 * 1024)) throw new Error('Выберите MP4 или WebM до 200 МБ.');
      const src = file ? (temporary = URL.createObjectURL(file)) : url.trim();
      if (!file && !/^(https?:\/\/|\/(?!\/))/.test(src)) throw new Error('Укажите HTTPS-ссылку или путь от корня сайта.');
      const duration = await videoMetadata(src, abort.signal);
      const saved = file ? await uploadVideo(file, source, abort.signal) : src;
      if (abort.signal.aborted) return;
      api?.setVideoSource?.(source); api?.setVideo?.(parseVideo(createVideo(saved, file?.name.slice(0, 120) || 'Фоновое видео', duration)));
      onSelect(VIDEO_ID); setOpen(false);
    } catch (reason) { if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { if (temporary) URL.revokeObjectURL(temporary); if (!abort.signal.aborted) setBusy(false); }
  }
  return <div className="scene-video__add">
    <button type="button" disabled={busy} aria-expanded={open} onClick={() => setOpen(!open)}><Film size={15} />{api.video?.() ? 'Заменить видео' : 'Добавить видео'}</button>
    {open && <div><small>MP4 / WebM, до 200 МБ. Файл сохраняется в папке media компонента. Замена создаст новую разметку таймкодов.</small>
      <label>Файл видео<input aria-label="Файл видео" type="file" accept="video/mp4,video/webm,.mp4,.webm" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void add(file); }} /></label>
      <label>Ссылка на видео<input aria-label="Ссылка на видео" value={url} disabled={busy} onChange={e => setURL(e.target.value)} /></label>
      <button type="button" disabled={busy || !url.trim()} onClick={() => void add()}>Загрузить по ссылке</button>
      {busy && <p role="status">Читаем и сохраняем видео…</p>}{error && <p role="alert">{error}</p>}
    </div>}
  </div>;
}

export function VideoPanel({ api }: { api: SceneEditorAPI }) {
  const [video, setVideo] = useState(() => api.video!()!);
  const [status, setStatus] = useState(() => api.videoStatus?.()), [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(video.anchors[0].id);
  const [picking, setPicking] = useState<string | null>(null);
  const [targets, setTargets] = useState<ReturnType<typeof discoverTargets>>([]);
  const anchorElements = useRef(new Map<string, HTMLDetailsElement>());
  const revealAnchor = useRef(false);
  const selectAnchor = (id: string) => { revealAnchor.current = true; setSelected(id); };
  useEffect(() => {
    if (!revealAnchor.current || !selected) return;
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
    setStatus(previous => next?.error === previous?.error && next?.warning === previous?.warning ? previous : next);
  }), [api]);
  useEffect(() => () => api.previewVideo?.(null), [api]);
  function change(patch: Partial<SceneVideo>) {
    try { const next = parseVideo({ ...video, ...patch }); api.setVideo?.(next); setVideo(next); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
  }
  const segments = videoSegments(video), total = segments.reduce((sum, segment) => sum + segment.distance, 0);
  function selector(id: string, value: string) {
    change(id === 'wrapper' ? { wrapper: value } : id === 'scrollContainer' ? { scrollContainer: value } : { anchors: video.anchors.map(a => a.id === id ? { ...a, selector: value } : a) });
  }
  function selectorField(id: string, title: string, value: string) {
    return <div className="scene-video__selector"><label>{title}<input list="scene-video-targets" aria-label={title} value={value} placeholder={id === 'scrollContainer' ? 'Автоматически · или #scroll-container' : id === 'wrapper' ? 'Необязательно · #video-story' : '#section-id'} onChange={e => selector(id, e.target.value)} /></label><button type="button" onClick={() => setPicking(id)} aria-label={`Выбрать: ${title}`}>Выбрать на странице</button></div>;
  }
  return <><div className="scene-video" style={picking ? { display: 'none' } : undefined}>
    <VideoTimeline api={api} video={video} selected={selected} onSelect={selectAnchor} onAdd={time => {
      const anchor = { id: `video-${crypto.randomUUID()}`, name: 'Новая точка', time, selector: '', hold: 0 };
      change({ anchors: [...video.anchors, anchor].sort((a, b) => a.time - b.time) }); api.previewVideo?.(time); selectAnchor(anchor.id);
    }} />
    {error && <p role="alert">{error}</p>}
    {status?.error && <p role="alert">{status.error}</p>}{status?.warning && <p role="status">{status.warning}</p>}
    <details className="scene-video__settings"><summary>Видео и прокрутка</summary><div className="scene-video__settings-body">
      <label>Название видео<input aria-label="Название видео" value={video.name} onChange={e => change({ name: e.target.value })} /></label>
      <label><input type="checkbox" checked={video.enabled} onChange={e => change({ enabled: e.target.checked })} /> Показывать видео вместо 3D</label>
      <small>Объекты 3D сохранены. Снимите галочку или удалите видео, чтобы вернуться к ним.</small>
      <label>Заполнение холста<select aria-label="Заполнение холста" value={video.fit} onChange={e => change({ fit: e.target.value as SceneVideo['fit'] })}><option value="cover">Заполнить — обрезать края</option><option value="contain">Вписать — показать целиком</option></select></label>
      <small>Длительность файла: {video.duration.toFixed(3)} с · без звука</small>
      <div className="scene-video__row">
        <Numeric label="Начало видео, с" value={video.start} max={video.anchors[1].time - .001} onChange={start => change({ start, anchors: video.anchors.map((a, i) => i === 0 ? { ...a, time: start } : a) })} />
        <Numeric label="Конец видео, с" value={video.end} min={video.anchors.at(-2)!.time + .001} max={video.duration} onChange={end => change({ end, anchors: video.anchors.map((a, i) => i === video.anchors.length - 1 ? { ...a, time: end } : a) })} />
      </div>
      <p>Отмечайте якоря на шкале и выбирайте компонент для каждого отрезка ниже. Его зона прокрутки получит рассчитанную высоту, а контент — окно высотой не более одного экрана. Длинный контент прокручивается вместе с видео.</p>
      <label>CSS-класс фонового слоя<input aria-label="CSS-класс фонового слоя" value={video.backdropClass ?? ''} placeholder="product-video-background" onChange={event => change({ backdropClass: event.target.value })} /></label>
      <label><input type="checkbox" checked={video.stickyExit ?? false} onChange={event => change({ stickyExit: event.target.checked })} /> Уходить вместе с последней секцией (sticky)</label>
      <small>Включено — фон уходит вверх вместе с последней секцией. Выключено — фон закреплён и обрезается по границе участка. Настройка независима от ограничения скорости.</small>
      {selectorField('scrollContainer', 'Контейнер общей прокрутки', video.scrollContainer ?? '')}
      <div className="scene-video__row"><button type="button" onClick={() => change({ scrollContainer: 'html' })}>Вся страница</button><button type="button" onClick={() => change({ scrollContainer: '' })}>Определять автоматически</button></div>
      <small>Укажите общий блок секций, например #root, или сам прокручиваемый контейнер. Для обычной обёртки источник скролла определяется автоматически — менять overflow не нужно. Пустое поле — автоматический поиск; html — прокрутка страницы.</small>
      {selectorField('wrapper', 'Обёртка видео и секций', video.wrapper)}
      <small>Обёртка истории необязательна и задаёт область видео, а не источник прокрутки. Секции могут находиться внутри разных обёрток компонентов. Фоновый слой создаётся автоматически; canvas не занимает отдельное место перед секциями.</small>
      <button type="button" onClick={() => setTargets(discoverTargets())}>Найти секции на странице</button>
      <datalist id="scene-video-targets">{targets.map(t => <option key={t.selector} value={t.selector}>{t.name}</option>)}</datalist>
      <Numeric label="Пикселей прокрутки на секунду видео" value={video.pixelsPerSecond} min={1} max={10000} onChange={pixelsPerSecond => change({ pixelsPerSecond })} />
      <label><input type="checkbox" checked={video.limitScrollToVideo ?? false} onChange={event => change({ limitScrollToVideo: event.target.checked })} /> Включить ограничения скорости</label>
      {video.limitScrollToVideo && <Numeric label="Максимальная скорость видео, ×" value={video.maxScrollVideoRate ?? 1} min={.1} max={100} onChange={maxScrollVideoRate => change({ maxScrollVideoRate })} />}
      {!video.limitScrollToVideo && <small>Ограничения выключены для всех участков. Настройки сохраняются.</small>}
      <small>Лимит 2× позволяет пройти до двух секунд видео за секунду — вперёд и назад. Можно задать дробное значение от 0.1× до 100×. Вне участка прокрутка обычная.</small>
      {video.limitScrollToVideo && <>
        <label><input type="checkbox" checked={video.accumulateScroll ?? true} onChange={event => change({ accumulateScroll: event.target.checked })} /> Накапливать прокрутку</label>
        <small>Включено — быстрые жесты догоняются постепенно. Выключено — лишнее движение отбрасывается после каждого кадра, без дальнейшего догоняния. На первом и последнем якоре очередь всегда сбрасывается; дальше можно скроллить новым движением.</small>
      </>}
      <fieldset disabled={video.limitScrollToVideo} style={{ border: 0, padding: 0, margin: 0 }}><SmoothingControl value={video.smoothingMs ?? 0} onChange={smoothingMs => change({ smoothingMs })} /></fieldset>
      <label>Показ контента<select value={video.contentMode ?? 'continuous'} onChange={event => change({ contentMode: event.target.value as SceneVideo['contentMode'] })}>
        <option value="continuous">Непрерывный поток</option>
        <option value="switch">Смена по якорям</option>
      </select></label>
      <small>{video.contentMode === 'switch' ? 'Текст прокручивается в закреплённом окне. На следующем якоре предыдущий блок скрывается и появляется новый.' : 'Блоки плавно идут друг за другом, как при обычной прокрутке.'}</small>
      <Numeric label="Плавность текста, мс" value={video.contentSmoothingMs ?? DEFAULT_CONTENT_SMOOTHING_MS} max={2000} onChange={contentSmoothingMs => change({ contentSmoothingMs })} />
      <small>Смягчает движение текста, включая последний блок. 0 — без сглаживания. Работает независимо от ограничения скорости видео.</small>
      {video.limitScrollToVideo && <small>При ограничении скорости дополнительное сглаживание отключено, чтобы видео не ускорялось при догонянии.</small>}
      <label><input type="checkbox" checked={video.useScrollSpeed} onChange={e => change({ useScrollSpeed: e.target.checked })} /> Расчёт по скорости скролла</label>
      <small>Скорость = изменение таймкода / прошедшее время. Быстрый скролл ускоряет видео; обратный — перематывает назад. Привязка к якорям сохраняется. Предел скорости задаётся галочкой и числовым лимитом выше.</small>
      <p>Расстояние пути: <strong>{Math.round(total)} px</strong>. Последняя секция получает минимум одну высоту окна, чтобы конечный таймкод был достижим.</p>
    </div></details>
    <div className="scene-video__anchors">
      {video.anchors.map((a, i) => <details className="scene-video__anchor" key={a.id} ref={element => { if (element) anchorElements.current.set(a.id, element); else anchorElements.current.delete(a.id); }} open={selected === a.id}>
        <summary onClick={event => { event.preventDefault(); setSelected(selected === a.id ? null : a.id); }}><span>{i + 1} · {a.name}</span><small>{a.time} с{segments[i] ? ` → ${segments[i].end.time} с · ${Math.round(segments[i].distance)} px` : ' · конец'}</small></summary>
        <div className="scene-video__anchor-body">
        <div className="scene-video__row"><strong>{i === 0 ? 'Начало' : i === video.anchors.length - 1 ? 'Конец' : `Точка ${i + 1}`}</strong><small>{Math.round(segments[i]?.offset ?? total)} px от начала</small>
          {i > 0 && i < video.anchors.length - 1 && <button type="button" aria-label={`Удалить таймкод ${i + 1}`} onClick={() => { change({ anchors: video.anchors.filter(item => item.id !== a.id) }); setSelected(video.anchors[i - 1].id); }}><Trash2 size={14} /></button>}
        </div>
        <label>Имя точки<input aria-label={`Имя точки видео ${i + 1}`} value={a.name} onChange={e => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, name: e.target.value } : item) })} /></label>
        <Numeric label={`Таймкод ${i + 1}, с`} value={a.time} min={i ? video.anchors[i - 1].time + .001 : 0} max={i < video.anchors.length - 1 ? video.anchors[i + 1].time - .001 : video.duration} onChange={time => change({ ...(i === 0 ? { start: time } : i === video.anchors.length - 1 ? { end: time } : {}), anchors: video.anchors.map(item => item.id === a.id ? { ...item, time } : item) })} />
        <Numeric label={`Z-index секции ${i + 1}`} value={a.zIndex ?? 0} min={-1000} max={1000} onChange={zIndex => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, zIndex } : item) })} />
        <small>Видео — слой −1; секция по умолчанию — 0, поверх видео. Индекс действует внутри контекста наложения её родителя.</small>
        {selectorField(a.id, `Секция видео ${i + 1}`, a.selector)}
        <label><input type="checkbox" aria-label={`Сброс накопления на якоре ${i + 1}`} checked={i === video.anchors.length - 1 || (a.resetScrollOnEnter ?? false)} disabled={i === video.anchors.length - 1} onChange={event => change({ anchors: video.anchors.map(item => item.id === a.id ? { ...item, resetScrollOnEnter: event.target.checked } : item) })} /> Сбрасывать накопление на этом якоре</label>
        <small>{i === video.anchors.length - 1 ? 'На последнем якоре сброс обязателен: очередь не переносится на следующие блоки.' : 'При пересечении якоря в любом направлении очередь останавливается на нём. Дальше — с нового ввода прокрутки.'}</small>
        {segments[i] && <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>Участок до следующего якоря: {segments[i].end.name}</legend>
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
        {segments[i] && <small>Прокрутка участка: {Math.round(segments[i].distance)} px · от {a.time} до {segments[i].end.time} с.</small>}
      </div></details>)}
    </div>

  </div>{picking && <AnchorPicker onCancel={() => setPicking(null)} onChoose={target => { selector(picking, target.selector); setPicking(null); }} />}</>;
}

/** Keep playback ticks local: the section forms do not rerender on every video frame. */
function VideoTimeline({ api, video, selected, onSelect, onAdd }: {
  api: SceneEditorAPI; video: SceneVideo; selected: string | null;
  onSelect(id: string): void; onAdd(time: number): void;
}) {
  const [status, setStatus] = useState(() => api.videoStatus?.());
  const [position, setPosition] = useState<number | null>(null);
  useEffect(() => api.onVideoStatus?.(() => { setStatus(api.videoStatus?.()); setPosition(null); }), [api]);
  const time = Math.max(video.start, Math.min(video.end, position ?? status?.target ?? video.start));
  const progress = (time - video.start) / (video.end - video.start) * 100;
  const seek = (value: number) => { setPosition(value); api.previewVideo?.(value); };
  return <div className="scene-v2__sticky scene-video__timeline" aria-label="Время и якоря видео">
    <div className="scene-editor__transport scene-v2__transport" role="group" aria-label="Предпросмотр видео">
      <button type="button" className="scene-v2__transport-icon scene-v2__play" aria-label="Проиграть видео" title="Проиграть видео" aria-pressed={status?.playing ?? false} onClick={() => { setPosition(null); void api.playVideo?.(); }}><Play size={16} /></button>
      <button type="button" className="scene-v2__transport-icon scene-v2__stop" aria-label="Остановить предпросмотр видео" title="Вернуться к скроллу" onClick={() => { setPosition(null); api.previewVideo?.(null); }}><Square size={14} /></button>
      <button type="button" className="scene-v2__transport-icon scene-v2__add-frame" aria-label="Добавить якорь в текущем таймкоде" title="Добавить якорь в текущем таймкоде" disabled={video.anchors.length >= 100 || video.anchors.some(a => Math.abs(a.time - time) < .001)} onClick={() => onAdd(time)}><Plus size={16} /></button>
      <span className="scene-v2__progress-slider">
        <input type="range" aria-label="Таймкод предпросмотра видео" aria-valuetext={`${time.toFixed(3)} с`} min={video.start} max={video.end} step={.001} value={time} onChange={e => seek(Number(e.target.value))} />
        <span className="scene-v2__frame-marks" role="group" aria-label="Якоря на шкале видео">
          {video.anchors.map((anchor, i) => <button type="button" key={anchor.id} className="scene-v2__frame-mark" style={{ left: `${(anchor.time - video.start) / (video.end - video.start) * 100}%` }} aria-label={`Якорь ${i + 1}: ${anchor.name}, ${anchor.time} с`} aria-pressed={selected === anchor.id} title={`${anchor.name} · ${anchor.time} с`} onClick={() => { seek(anchor.time); onSelect(anchor.id); }}><span className="scene-v2__frame-tick" /><span className="scene-v2__frame-value">{Number(anchor.time.toFixed(2))}</span></button>)}
        </span>
        <output className="scene-v2__progress-thumb-label" aria-hidden="true" style={{ left: `${progress}%`, transform: `translateX(-${progress}%)` }}>{Number(time.toFixed(2))}</output>
      </span>
      <span className="scene-video__duration">{Number(video.end.toFixed(2))} с</span>
    </div>
    <small>{status?.preview ? 'Предпросмотр · Stop возвращает управление скроллу' : 'Управление скроллом'}{video.useScrollSpeed ? ` · ${(status?.rate ?? 0).toFixed(2)}×` : ''}</small>
    <Numeric label="Точный таймкод предпросмотра, с" value={time} min={video.start} max={video.end} onChange={seek} />
  </div>;
}
