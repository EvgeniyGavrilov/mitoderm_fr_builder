import { AddVideo, VideoPanel } from '../video/VideoPanel';
import { isSceneEditorScroll } from '../scrollAnchors';
import { useEditorRuntime } from '../useEditorRuntime';
import { useSceneFile } from '../SceneFileContext';
import { CameraControls, useCameraViews } from '../CameraControls';
import { TransformToolbar } from '../TransformToolbar';
import type { GizmoMode } from '../viewportGizmo';
import { ResizableWorkspace } from '../ResizableWorkspace';
import { EditorLauncher, useEditorExtensions } from '../EditorExtensions';
import { ObjectSettingsPanel } from '../ObjectSettingsPanel';
import { SceneObjectTools } from '../SceneObjectTools';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { emptyProject, properties, uid, type AnimationClip, type Property, type SceneProject } from '../model';
import type { SceneEditorAPI, SceneObjectInfo } from '../sceneBridge';
import { parsePresets, PRESET_STORAGE_KEY } from '../presets';
import { NumberField } from '../NumberField';
import { ObjectTree, useSceneVisibility } from '../ObjectTree';
import { ClipEditor, ValuesEditor } from './ClipEditor';
import { initialTimeline, newClip, newTrack, savePreset, deletePreset, parseTimeline, PRESETS_KEY, putTrack, rebaseClip, stepStart, timePosition, validateClip, withAnchors, type TimelineProject, type Track } from './model';
import { readRoute, TimelinePlayer } from './runtime';
import { AnchorHighlight, AnchorPicker } from '../anchors/AnchorPicker';
import { discoverTargets, resolvePageTarget, type AnchorTarget } from '../anchors/targets';
import { isSceneSlide } from '../slidePlayback';
import '../SceneEditor.css';
import './SceneEditor.css';

type Tab = 'anchors' | 'animations' | 'presets' | 'object';
const tabs: [Tab, string][] = [['anchors', '1 · Якоря'], ['animations', '2 · Анимации'], ['presets', 'Пресеты'], ['object', 'Объект']];
export function SceneEditorV2({ api, storageKey = 'mitoderm:scene:v53', initialProject }: { api?: SceneEditorAPI; storageKey?: string; initialProject?: SceneProject }) {
  const key = `${storageKey}:v2`;
  const extensions = useEditorExtensions();
  const fileScene = useSceneFile();
  const [open, setOpen] = useState(false);
  useEditorRuntime(api, open);
  const visibility = useSceneVisibility(api, storageKey, open);
  const cameraViews = useCameraViews(api, storageKey, open);
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>('translate'), [canvasOnly, setCanvasOnly] = useState(false);
  const [status, setStatus] = useState(''), [project, setProject] = useState<TimelineProject>(() => initialTimeline(initialProject));
  const [tab, setTab] = useState<Tab>('anchors');
  const [targetId, setTarget] = useState('envelope'), [objects, setObjects] = useState<SceneObjectInfo[]>([]);
  const [selectedVideoAnchor, setSelectedVideoAnchor] = useState<string | null>(null);
  const [applyObjects, setApplyObjects] = useState(Boolean(fileScene)), [axes, setAxes] = useState(true), [opacity, setOpacity] = useState(96);
  const [draft, setDraft] = useState<{ clip: AnimationClip; step?: string; index: number } | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | 'all'>(0), [previewProgress, setPreviewProgress] = useState(0);
  const [previewReset, setPreviewReset] = useState(0);
  const [previewActive, setPreviewActive] = useState(false);
  const [scrollPosition, setScrollPosition] = useState<{ index: number; percent: number } | null>(null);
  const [diagnostic, setDiagnostic] = useState(''), [discovered, setDiscovered] = useState<AnchorTarget[]>([]);
  const [search, setSearch] = useState(''), [insertion, setInsertion] = useState<number | null>(null);
  const [picking, setPicking] = useState<{ replace?: string; index: number } | null>(null), [highlight, setHighlight] = useState<Element | null>(null);
  const history = useRef<{ undo: TimelineProject[]; redo: TimelineProject[] }>({ undo: [], redo: [] });
  const file = useRef<HTMLInputElement>(null);
  const videoConfig = api?.video?.();
  const selectedVideoAnchorId = videoConfig?.anchors.some(anchor => anchor.id === selectedVideoAnchor) ? selectedVideoAnchor : null;
  const object = objects.find(item => item.id === targetId), track = project.tracks.find(item => item.targetId === targetId);
  const channels = object?.channels ?? Object.keys(properties) as Property[];
  const player = useMemo(() => new TimelinePlayer({ ...project, objects: applyObjects ? project.objects : initialProject?.objects ?? {} }), [project, applyObjects, initialProject]);
  const effectiveBase = player.project.objects[targetId] ?? {};
  useEffect(() => {
    if (fileScene) { setProject(fileScene.current().timeline ?? initialTimeline(fileScene.current().animations ?? initialProject)); return; }
    try {
      const saved = localStorage.getItem(key);
      const loaded = saved ? parseTimeline(saved) : initialTimeline(initialProject);
      const library = localStorage.getItem(PRESETS_KEY);
      if (library) {
        const presets = parseTimeline(JSON.stringify({ ...initialTimeline(), presets: JSON.parse(library) })).presets;
        loaded.presets = [...loaded.presets, ...presets.filter(preset => !loaded.presets.some(item => item.id === preset.id))];
      }
      setProject(loaded);
    } catch (error) { setStatus(`Сохранение не загружено: ${error instanceof Error ? error.message : 'ошибка'}. Исходный файл сохранён в браузере.`); }
    try { const saved = localStorage.getItem(`${storageKey}:background-transparency`); if (saved !== null && Number.isFinite(Number(saved))) setOpacity(Math.min(100, Math.max(0, 100 - Number(saved)))); } catch { /* Use the default appearance. */ }
  }, [key, initialProject, storageKey, fileScene?.initial]);
  useEffect(() => { if (open) { api?.configure(emptyProject()); api?.setPlayback?.(player); } }, [api, open, player]);
  useEffect(() => {
    if (!api || !open) return;
    const update = () => { const next = api.objects(); setObjects(next); setTarget(id => next.some(item => item.id === id) ? id : next[0]?.id ?? ''); };
    update(); return api.onObjectsChange?.(update);
  }, [api, open]);
  useEffect(() => { api?.showAxes?.(open && axes ? targetId : null); return () => api?.showAxes?.(null); }, [api, open, axes, targetId]);
  useEffect(() => api?.onEvent?.(() => { setPreviewReset(value => value + 1); setPreviewProgress(0); setPreviewActive(false); }), [api]);
  useEffect(() => {
    if (!open) return;
    const check = () => {
      const { reading, error } = readRoute(project.anchors);
      setDiagnostic(error ?? '');
      const next = reading ? { index: reading.index, percent: Math.round(reading.progress * 100) } : null;
      setScrollPosition(previous => previous?.index === next?.index && previous?.percent === next?.percent ? previous : next);
    };
    let frame = 0;
    const onScroll = (event: Event) => {
      if (!isSceneEditorScroll(event) && !frame) frame = requestAnimationFrame(() => { frame = 0; check(); });
    };
    check(); window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', check);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', check); };
  }, [project.anchors, open]);
  function stopPreview() {
    if (player.preview) setPreviewReset(value => value + 1);
    player.preview = null; setPreviewActive(false); api?.refresh?.();
  }
  useEffect(() => {
    api?.setGizmo?.(open && axes && !object?.camera ? targetId : null, gizmoMode);
    return () => api?.setGizmo?.(null, gizmoMode);
  }, [api, open, axes, targetId, object?.camera, gizmoMode]);
  useEffect(() => api?.onTransform?.((id, values) => {
    setApplyObjects(true); setDraft(null);
    change({ ...project, objects: { ...project.objects, [id]: { ...project.objects[id], ...values } } });
    setStatus('Исходное положение изменено. Назначенная анимация остаётся включённой.');
  }), [api, project]);
  function change(next: TimelineProject) {
    history.current.undo = [...history.current.undo.slice(-49), project]; history.current.redo = [];
    setProject(next); stopPreview();
    if (fileScene) { fileScene.updateProject('2', next); setStatus('Есть изменения. Нажмите «Сохранить сцену».'); return; }
    try {
      localStorage.setItem(key, JSON.stringify(parseTimeline(JSON.stringify(next))));
      if (next.presets !== project.presets) {
        const json = localStorage.getItem(PRESETS_KEY);
        const library = json ? parseTimeline(JSON.stringify({ ...initialTimeline(), presets: JSON.parse(json) })).presets : [];
        const merged = [...library.filter(clip => !next.presets.some(item => item.id === clip.id)), ...next.presets];
        parseTimeline(JSON.stringify({ ...initialTimeline(), presets: merged }));
        localStorage.setItem(PRESETS_KEY, JSON.stringify(merged));
      }
      setStatus('Проект v2 сохранён в этом браузере.');
    }
    catch (error) { setStatus(`Изменения пока не сохранены: ${error instanceof Error ? error.message : 'ошибка хранилища'}`); }
  }
  function undo(redo = false) {
    const from = redo ? history.current.redo : history.current.undo, to = redo ? history.current.undo : history.current.redo;
    const next = from.pop(); if (!next) return; to.push(project); setDraft(null); setProject(next); stopPreview();
    if (fileScene) { fileScene.updateProject('2', next); setStatus('Есть изменения. Нажмите «Сохранить сцену».'); return; }
    try { localStorage.setItem(key, JSON.stringify(next)); setStatus('Проект v2 сохранён.'); } catch { setStatus('Изменения не сохранены: хранилище недоступно.'); }
  }
  function updateTrack(patch: Partial<Track>) { change(putTrack(project, { ...(track ?? newTrack(targetId)), ...patch })); }
  function addAnchor(index: number, selector = '', name = 'Новый якорь') {
    const anchors = [...project.anchors]; anchors.splice(index, 0, { id: uid(), name, selector, edge: 'start', viewport: 0 });
    setDraft(null); change(withAnchors(project, anchors));
  }
  const insertionIndex = insertion === null ? Math.max(0, project.anchors.length - 1) : Math.min(insertion, project.anchors.length);
  function discover() { setDiscovered(discoverTargets()); }
  function sceneSlide(selector: string) { try { return isSceneSlide(resolvePageTarget(selector)); } catch { return false; } }
  function chooseTarget(target: AnchorTarget, destination = picking ?? { index: insertionIndex }) {
    if (destination.replace) change({ ...project, anchors: project.anchors.map(anchor => anchor.id === destination.replace ? { ...anchor, selector: target.selector, name: target.name } : anchor) });
    else addAnchor(destination.index, target.selector, target.name);
    setPicking(null); setHighlight(null);
  }
  function locate(selector: string, scroll = false) {
    try { const element = resolvePageTarget(selector); setHighlight(element); if (scroll) element.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); }
    catch (error) { setHighlight(null); setStatus(String(error)); }
  }
  async function saveClip(clip: AnimationClip, step?: string) {
    try {
      const saved = validateClip(clip);
      const updated = savePreset(project, saved);
      if (fileScene) {
        let next = updated;
        if (step) next = putTrack(next, { ...(track ?? newTrack(targetId)), steps: { ...next.tracks.find(item => item.targetId === targetId)?.steps, [step]: saved } });
        await fileScene.save({ timeline: next }); change(next); setDraft(null); setStatus('Анимация сохранена в scene.json.'); return;
      }
      const library = localStorage.getItem(PRESETS_KEY);
      const existing = library ? parseTimeline(JSON.stringify({ ...initialTimeline(), presets: JSON.parse(library) })).presets : [];
      // Commit a named preset before assigning it. A failed save never changes playback.
      const libraryNext = [...existing.filter(item => item.id !== saved.id), saved];
      parseTimeline(JSON.stringify({ ...initialTimeline(), presets: libraryNext }));
      localStorage.setItem(PRESETS_KEY, JSON.stringify(libraryNext));
      let next = updated;
      if (step) next = putTrack(next, { ...(track ?? newTrack(targetId)), steps: { ...next.tracks.find(item => item.targetId === targetId)?.steps, [step]: saved } });
      localStorage.setItem(key, JSON.stringify(parseTimeline(JSON.stringify(next))));
      change(next); setDraft(null); setStatus(step ? 'Анимация сохранена в пресеты и назначена шагу.' : 'Пресет сохранён. Его можно выбрать в любом шаге.');
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Не удалось сохранить анимацию. Шаг не изменён.'); }
  }
  function assign(step: string, presetId: string) {
    if (!presetId) return;
    const preset = project.presets.find(item => item.id === presetId); if (!preset) return;
    updateTrack({ steps: { ...track?.steps, [step]: structuredClone(preset) } });
  }
  function preview(clip: AnimationClip, progress: number, index: number) {
    const anchor = project.anchors[index]; if (!anchor) return;
    player.preview = { targetId, index, progress, track: { ...(track ?? newTrack(targetId)), steps: { ...track?.steps, [anchor.id]: clip } } }; setPreviewActive(true); api?.refresh?.();
  }
  function pathPreviewPosition(selection: number | 'all', progress: number) {
    return selection === 'all'
      ? timePosition(track ?? newTrack(targetId), project.anchors, progress)
      : { index: Math.min(selection, Math.max(0, project.anchors.length - 2)), progress };
  }
  function previewPath(selection: number | 'all', progress: number) {
    setPreviewIndex(selection); setPreviewProgress(progress);
    if (!track || project.anchors.length < 2) return;
    player.preview = { targetId, ...pathPreviewPosition(selection, progress) };
    setPreviewActive(true); api?.refresh?.();
  }
  const pathPosition = pathPreviewPosition(previewIndex, previewProgress);
  function download(value: unknown, name: string) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const close = () => { setOpen(false); setDraft(null); setPicking(null); setHighlight(null); stopPreview(); api?.highlight(null); };
  return createPortal(<><div className="scene-editor scene-v2" data-editor-tools dir="ltr" onKeyDown={event => { if (event.key === 'Escape') close(); }}>
    <EditorLauncher>

    <button type="button" className="scene-editor__toggle" aria-expanded={open} onClick={() => open ? close() : setOpen(true)}>◈ Редактор 3D · v2</button>
    </EditorLauncher>
    {open && canvasOnly && <div className="scene-editor__canvas-toolbar"><strong>{object?.name}</strong><TransformToolbar mode={gizmoMode} onMode={setGizmoMode} compact onCompact={() => setCanvasOnly(false)} camera={object?.camera} /></div>}
    {open && !canvasOnly && !picking && <section className="scene-editor__panel" aria-label="Редактор анимаций 3D v2" style={{ '--scene-editor-bg-opacity': opacity / 100 } as CSSProperties}>
      <header>{extensions.versionControl}<div><strong>{object?.video ? 'Путь видео' : 'Путь сцены'}</strong><small>{object?.video ? 'Таймкоды → секции страницы' : 'Общие якоря → одна последовательность на объект'}</small></div><button type="button" aria-label="Закрыть редактор" onClick={close}>×</button></header>
      {!object?.video && <div className="scene-editor__toolbar"><button type="button" disabled={!history.current.undo.length} onClick={() => undo()}>↶ Отменить</button><button type="button" disabled={!history.current.redo.length} onClick={() => undo(true)}>↷ Повторить</button>
        <button type="button" onClick={() => { try { download(parseTimeline(JSON.stringify(project)), 'scene-animation-v2.json'); } catch (error) { setStatus(String(error)); } }}>Экспорт JSON</button>
        <button type="button" onClick={() => file.current?.click()}>Импорт v2</button>
        <input ref={file} hidden type="file" accept=".json,application/json" aria-label="Импорт проекта v2" onChange={async event => { const selected = event.target.files?.[0]; event.target.value = ''; if (!selected) return; try { if (selected.size > 2_000_000) throw new Error('Максимум 2 МБ.'); const next = parseTimeline(await selected.text()); setDraft(null); change(next); } catch (error) { setStatus(String(error)); } }} />
      </div>}
      <label className="scene-editor__background-control"><span>Прозрачность фона</span><input type="range" aria-label="Прозрачность фона редактора" min={0} max={100} value={100 - opacity} onChange={event => { const value = Number(event.target.value); setOpacity(100 - value); try { localStorage.setItem(`${storageKey}:background-transparency`, String(value)); } catch { /* Current value still applies. */ } }} /><output>{100 - opacity}%</output></label>
      {!api && <p>Сцена загружается или WebGL недоступен.</p>}
      {status && <p role="status" aria-label="Состояние проекта">{status}</p>}
      {!object?.video && <div className="scene-editor__viewport-tools"><TransformToolbar mode={gizmoMode} onMode={setGizmoMode} compact={false} onCompact={() => setCanvasOnly(true)} camera={object?.camera} /><label className="scene-editor__axes-control"><input type="checkbox" checked={axes} onChange={event => setAxes(event.target.checked)} /> Оси объекта <span className="scene-editor__axis-key"><span className="axis-x">X</span> — красный · <span className="axis-y">Y</span> — зелёный · <span className="axis-z">Z</span> — синий</span></label></div>}
      <ResizableWorkspace storageKey={storageKey}><aside aria-label="Объекты сцены"><strong>Объекты</strong><AddVideo api={api} source={fileScene ? extensions.source : undefined} onSelect={id => { setTarget(id); setSelectedVideoAnchor(null); setTab('object'); }} />
        {videoConfig && <button type="button" onClick={() => { stopPreview(); setDraft(null); setTarget('scene-video'); setSelectedVideoAnchor(null); setTab('object'); }}>Реверс-видео</button>}
        <ObjectTree onGroup={api?.groupObjects ? (id, targetId) => { stopPreview(); setDraft(null); return api.groupObjects!(id, targetId); } : undefined} onRenameGroup={api?.renameGroup} onReparent={api?.reparent ? (id, parentId) => { stopPreview(); setDraft(null); api.reparent!(id, parentId); } : undefined} onRemove={api?.removeObject ? id => { stopPreview(); setDraft(null); api.highlight(null); if (id === 'scene-video') setSelectedVideoAnchor(null); if (visibility.solo === id) visibility.toggleSolo(id); api.removeObject!(id); } : undefined} objects={objects} inactive={videoConfig?.enabled ? objects.filter(item => !item.video).map(item => item.id) : []} selected={targetId} hidden={videoConfig && !videoConfig.enabled ? [...visibility.hidden, 'scene-video'] : visibility.hidden.filter(id => id !== 'scene-video')} onToggle={id => { if (id === 'scene-video' && videoConfig) api?.setVideo?.({ ...videoConfig, enabled: !videoConfig.enabled }); else visibility.toggle(id); }} canToggle={Boolean(api?.setHidden)} solo={visibility.solo} onSolo={visibility.toggleSolo} canSolo={Boolean(api?.setSolo) && !videoConfig?.enabled} onHighlight={id => api?.highlight(id)} onSelect={id => { stopPreview(); setDraft(null); const selectedObject = objects.find(item => item.id === id); setTarget(id); if (selectedObject?.video) setSelectedVideoAnchor(null); if (selectedObject?.camera || selectedObject?.video) setTab('object'); }} animated={project.tracks.filter(t => Object.keys(t.steps).length).map(t => t.targetId)}
          videoAnchors={videoConfig?.anchors ?? []} selectedAnchor={selectedVideoAnchorId} onSelectAnchor={id => { stopPreview(); setDraft(null); setTarget('scene-video'); setSelectedVideoAnchor(id); setTab('object'); }} />
      </aside><main><div className="scene-editor__tabs" role="tablist" aria-label="Раздел редактора">{(object?.video ? [['anchors', 'Якоря']] as [Tab, string][] : tabs).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={object?.video ? id === 'anchors' : tab === id} onClick={() => { setTab(id); setDraft(null); setHighlight(null); stopPreview(); }}>{label}</button>)}</div>
        <div className="scene-v2__playback-status" role="status" aria-label="Состояние воспроизведения">
          {object?.video ? 'Видео использует отдельные таймкоды и высоты секций.' : !api ? 'Ожидание подключения 3D-сцены.' : previewActive ? <>Ручной предпросмотр: скролл временно не управляет выбранным объектом. <button type="button" onClick={stopPreview}>Вернуться к скроллу / источнику</button></> : !track ? 'У выбранного объекта нет назначенных анимаций. Выберите пресет для шага или сохраните новую анимацию.' : !track.enabled ? 'Последовательность объекта выключена.' : track.driver === 'scroll' || track.driver === 'enter' ? diagnostic || (scrollPosition ? <>
            {track.driver === 'scroll' ? 'Скролл' : 'Положение в пути'} · шаг {scrollPosition.index + 1} · {scrollPosition.percent}%: {project.anchors[scrollPosition.index]?.name} → {project.anchors[scrollPosition.index + 1]?.name}.
            {' '}{track.steps[project.anchors[scrollPosition.index]?.id]?.name ?? 'Пустой шаг: положение объекта удерживается.'}
          </> : 'Измерение якорей…') : track.driver === 'event' ? `Ожидание события «${track.source}»; скролл не является источником.` : `Источник — внешний прогресс «${track.source}»; скролл не является источником.`}
        </div>
        <div className="scene-editor__content" role="tabpanel"><p className="scene-v2__context">{object?.name ?? targetId} · {object?.video ? 'Отдельный путь видео' : tab === 'anchors' ? 'Якоря общие для всей сцены' : 'Одна последовательность, без конкурирующих привязок'}</p>
          {object?.video && api && <VideoPanel api={api} source={fileScene ? extensions.source : undefined} selectedAnchorId={selectedVideoAnchorId} onSelectAnchor={setSelectedVideoAnchor} />}
          {!object?.video && tab === 'anchors' && <>
            <p>Задайте точки пути сверху вниз. Конец шага автоматически становится началом следующего. Пустой шаг удерживает предыдущее состояние.</p>
            {diagnostic && <p className="scene-v2__warning" role="alert">{diagnostic}</p>}
            <div className="scene-v2__anchor-search">
              <label>Куда добавить<select aria-label="Место нового якоря" value={insertion ?? 'before-last'} onChange={event => setInsertion(event.target.value === 'before-last' ? null : Number(event.target.value))}><option value="before-last">Перед последним якорем</option><option value={0}>В начало пути</option>{project.anchors.map((anchor, index) => <option key={anchor.id} value={index + 1}>После: {anchor.name}</option>)}</select></label>
              <button type="button" onClick={() => { setHighlight(null); setPicking({ index: insertionIndex }); }}>Выбрать на странице</button>
              <button type="button" onClick={discover}>Найти заголовки и секции</button>
              {discovered.length > 0 && <><label>Поиск компонента или товара<input aria-label="Поиск якоря" value={search} onChange={event => setSearch(event.target.value)} /></label>
                <div className="scene-v2__anchor-results" onMouseLeave={() => setHighlight(null)}>{discovered.filter(item => `${item.name} ${item.kind} ${item.selector}`.toLowerCase().includes(search.toLowerCase())).map(item => <button key={item.selector} type="button" onMouseEnter={() => locate(item.selector)} onFocus={() => locate(item.selector)} onBlur={() => setHighlight(null)} onClick={() => { try { chooseTarget({ ...item, element: resolvePageTarget(item.selector) }, { index: insertionIndex }); } catch (error) { setStatus(String(error)); } }}><small>{item.kind}</small>{item.name}</button>)}</div></>}
              <small>Приоритет — ID из props компонента. У списков с заданным ID элементы имеют формат id-0, id-1… После перестановки такой якорь следует за позицией.</small>
            </div>
            <div className="scene-v2__route">{project.anchors.map((anchor, index) => <div className="scene-editor__anchor" key={anchor.id}>
              <strong>{index === 0 ? '0% · Начало' : index === project.anchors.length - 1 ? '100% · Конец' : `Точка ${index + 1}`}</strong>
              <label>Название якоря<input aria-label={`Имя якоря ${index + 1}`} value={anchor.name} onChange={event => change({ ...project, anchors: project.anchors.map(a => a.id === anchor.id ? { ...a, name: event.target.value || 'Якорь' } : a) })} /></label>
              <label>CSS-селектор<input aria-label={`Селектор якоря ${index + 1}`} value={anchor.selector} onChange={event => change({ ...project, anchors: project.anchors.map(a => a.id === anchor.id ? { ...a, selector: event.target.value } : a) })} /></label>
              {sceneSlide(anchor.selector) && <label><input type="checkbox" aria-label={`Автовоспроизведение сцены ${index + 1}`} checked={anchor.autoplay ?? false} onChange={event => change({ ...project, anchors: project.anchors.map(item => item.id === anchor.id ? { ...item, autoplay: event.target.checked } : item) })} /> Автовоспроизведение <small>Видео сцены проигрывается один раз. Повтор можно включить в настройках видео.</small></label>}
              <label><input type="checkbox" aria-label={`Конец блока ${index + 1}`} checked={anchor.edge === 'end'} onChange={event => change({ ...project, anchors: project.anchors.map(a => a.id === anchor.id ? { ...a, edge: event.target.checked ? 'end' : 'start' } : a) })} /> Конец блока (без галочки — начало)</label>
              <NumberField label={`Точка окна ${index + 1}, %`} value={anchor.viewport * 100} min={0} max={100} step={1} onChange={value => change({ ...project, anchors: project.anchors.map(a => a.id === anchor.id ? { ...a, viewport: value / 100 } : a) })} />
              <small>0% окна — верх, 100% — низ.</small><div className="scene-editor__toolbar"><button type="button" aria-label={`Выбрать элемент для якоря ${index + 1}`} onClick={() => { setHighlight(null); setPicking({ replace: anchor.id, index }); }}>Выбрать другой элемент</button><button type="button" onClick={() => locate(anchor.selector, true)} onMouseEnter={() => locate(anchor.selector)} onMouseLeave={() => setHighlight(null)}>Показать на странице</button></div>
              <div className="scene-editor__toolbar"><button type="button" onClick={() => addAnchor(index + 1)}>＋ Якорь после</button>
                <button type="button" disabled={index === 0} aria-label={`Поднять якорь ${index + 1}`} onClick={() => { const anchors = [...project.anchors]; [anchors[index - 1], anchors[index]] = [anchors[index], anchors[index - 1]]; change(withAnchors(project, anchors)); }}>↑</button>
                <button type="button" disabled={project.anchors.length <= 2} aria-label={`Удалить якорь ${index + 1}`} onClick={() => change(withAnchors(project, project.anchors.filter(a => a.id !== anchor.id)))}>Удалить якорь</button></div>
            </div>)}</div>
            {project.anchors.length < 2 && <button type="button" onClick={() => addAnchor(project.anchors.length)}>Добавить якорь</button>}
            <p className="scene-editor__muted">При вставке, удалении или перестановке точки изменившиеся интервалы очищаются у всех объектов. Пресеты остаются в библиотеке. Можно отменить действие.</p>
          </>}
          {!object?.video && tab === 'animations' && <>
            <label>Источник прогресса<select aria-label="Источник прогресса" value={track?.driver ?? 'scroll'} onChange={event => updateTrack({ driver: event.target.value as Track['driver'] })}><option value="scroll">Прокрутка между якорями</option><option value="progress">Внешний прогресс 0–100%</option><option value="event">Событие</option><option value="enter">Появление пути в окне</option></select></label>
            {track && <><label><input type="checkbox" checked={track.enabled} onChange={event => updateTrack({ enabled: event.target.checked })} /> Последовательность активна</label>
              {['event', 'progress'].includes(track.driver) && <label>Имя источника<input aria-label="Имя источника" value={track.source} onChange={event => updateTrack({ source: event.target.value || 'invitation:open' })} /></label>}
              {track.driver === 'event' && <button type="button" onClick={() => { setDraft(null); api?.emit(track.source); }}>Запустить событие</button>}
              {track.driver === 'progress' && <label>Тестовый внешний прогресс<input aria-label="Тестовый внешний прогресс" type="range" min={0} max={1} step={.001} defaultValue={0} onChange={event => { stopPreview(); api?.setProgress(track.source, Number(event.target.value)); }} /></label>}
              {track.driver === 'scroll' && <label><input type="checkbox" checked={track.pin} onChange={event => updateTrack({ pin: event.target.checked })} /> Удерживать объект на экране</label>}
              {track.driver === 'scroll' && !track.pin && <small>Без удержания 3D-сцена остаётся в своей секции и уходит за экран при прокрутке страницы.</small>}
            </>}
            {diagnostic && (!track || ['scroll', 'enter'].includes(track.driver)) && <p className="scene-v2__warning">{diagnostic}</p>}
            <details><summary>Предпросмотр всего пути</summary><label>Диапазон<select value={previewIndex === 'all' ? 'all' : pathPosition.index} aria-label="Шаг предпросмотра" disabled={project.anchors.length < 2} onChange={event => previewPath(event.target.value === 'all' ? 'all' : Number(event.target.value), previewProgress)}><option value="all">Весь путь</option>{project.anchors.slice(0, -1).map((anchor, index) => <option key={anchor.id} value={index}>{anchor.name} → {project.anchors[index + 1].name}</option>)}</select></label>
              {previewIndex === 'all' && <small>0–100% всего пути выбранного объекта. Доли шагов соответствуют их длительностям; пустой шаг — пауза 1 с. При скролле скорость определяется расстоянием между якорями.</small>}
              <input type="range" aria-label={previewIndex === 'all' ? 'Прогресс всего пути' : 'Прогресс шага'} disabled={!track || project.anchors.length < 2} min={0} max={1} step={.001} value={previewProgress} onChange={event => previewPath(previewIndex, Number(event.target.value))} />
              {track && project.anchors.length >= 2 && <output aria-label="Позиция предпросмотра">{Math.round(previewProgress * 100)}%{previewIndex === 'all' ? ` пути · шаг ${pathPosition.index + 1} · ${Math.round(pathPosition.progress * 100)}%` : ''} · {project.anchors[pathPosition.index]?.name} → {project.anchors[pathPosition.index + 1]?.name}</output>}
              <button type="button" onClick={stopPreview}>Вернуться к источнику</button>
            </details>
            {project.anchors.slice(0, -1).map((anchor, index) => {
              const assigned = track?.steps[anchor.id], base = stepStart(track ?? newTrack(targetId), project.anchors, index, effectiveBase);
              return <article className="scene-v2__step" key={anchor.id} aria-label={`Шаг ${index + 1}`}>
                <h3>{index + 1}. {anchor.name} → {project.anchors[index + 1].name}</h3><p>{assigned ? `✓ ${assigned.name}` : 'Пустой шаг · удержание предыдущего состояния'}</p>
                <label>Сохранённый пресет<select aria-label={`Пресет шага ${index + 1}`} value="" onChange={event => assign(anchor.id, event.target.value)}><option value="">Выбрать и назначить…</option>{project.presets.map(preset => <option key={preset.id} value={preset.id}>{preset.name}</option>)}</select></label>
                <div className="scene-editor__toolbar"><button type="button" onClick={() => { stopPreview(); setDraft({ index, step: anchor.id, clip: newClip(base) }); }}>Создать анимацию шага</button>
                  {assigned && <><button type="button" onClick={() => { stopPreview(); setDraft({ index, step: anchor.id, clip: rebaseClip(assigned, base) }); }}>Изменить анимацию</button><button type="button" onClick={() => { const steps = { ...track!.steps }; delete steps[anchor.id]; setDraft(null); updateTrack({ steps }); }}>Очистить шаг</button></>}
                </div>
                {draft?.step === anchor.id && <details open><summary>Настройки анимации шага</summary><ClipEditor key={`${targetId}:${anchor.id}:${draft.clip.id}`} initial={draft.clip} lockedStart={base} previewReset={previewReset} channels={channels} onSave={clip => saveClip(clip, anchor.id)} onPreview={(clip, progress) => preview(clip, progress, index)} onStop={stopPreview} onCancel={() => { stopPreview(); setDraft(null); }} /></details>}
              </article>;
            })}
            {track && <button type="button" onClick={() => { setDraft(null); change({ ...project, tracks: project.tracks.filter(item => item.targetId !== targetId) }); }}>Удалить последовательность объекта</button>}
          </>}
          {!object?.video && tab === 'presets' && <>
            <p>Пресет хранит движение без объекта, якорей и источника прогресса. Изменения пресета применяются ко всем использующим его шагам; начало каждого шага остаётся продолжением предыдущего. Удаление пресета очищает эти шаги.</p>
            <button type="button" onClick={() => setDraft({ clip: newClip(), index: 0 })}>＋ Новый пресет</button>
            <button type="button" onClick={() => { try { const saved = fileScene ? JSON.stringify({ version: 1, presets: fileScene.initial.presetsV1 ?? [] }) : localStorage.getItem(PRESET_STORAGE_KEY); if (!saved) throw new Error('Сохранённых пресетов v1 нет.'); const imported = parsePresets(saved).flatMap(p => p.project.clips).map(clip => ({ ...clip, id: uid() })); change({ ...project, presets: [...project.presets, ...imported] }); setStatus('Пресеты v1 скопированы без привязок. Исходная библиотека сохранена.'); } catch (error) { setStatus(String(error)); } }}>Скопировать мои пресеты v1</button>
            <button type="button" onClick={() => { try { const saved = fileScene ? JSON.stringify(fileScene.initial.animations ?? emptyProject()) : localStorage.getItem(storageKey); if (!saved) throw new Error('Локального проекта v1 нет.'); const legacy = JSON.parse(saved); const imported = parseTimeline(JSON.stringify({ ...initialTimeline(), presets: legacy.clips })).presets.map(clip => ({ ...clip, id: uid() })); change({ ...project, presets: [...project.presets, ...imported] }); } catch (error) { setStatus(String(error)); } }}>Скопировать клипы проекта v1</button>
            <div className="scene-v2__preset-list">{project.presets.map(preset => <details key={preset.id}><summary>{preset.name}</summary><p>{preset.duration} мс · {preset.path?.type ?? 'ключевые кадры'}{preset.spin ? ` · вращение ${preset.spin.turns} оборотов` : ''}</p>
              <button type="button" onClick={() => { stopPreview(); setDraft({ index: 0, clip: structuredClone(preset) }); }}>Редактировать</button>
              <button type="button" onClick={() => { stopPreview(); setDraft({ index: 0, clip: { ...structuredClone(preset), id: uid(), name: `${preset.name} · копия` } }); }}>Создать копию</button>
              <button type="button" onClick={() => { try { const library = fileScene ? null : localStorage.getItem(PRESETS_KEY); if (library) localStorage.setItem(PRESETS_KEY, JSON.stringify(JSON.parse(library).filter((clip: AnimationClip) => clip.id !== preset.id))); setDraft(null); change(deletePreset(project, preset.id)); } catch { setStatus('Не удалось удалить пресет.'); } }}>Удалить из библиотеки</button>
            </details>)}</div>
            {draft && !draft.step && <ClipEditor key={draft.clip.id} initial={draft.clip} previewReset={previewReset} channels={channels} onSave={clip => saveClip(clip)} onPreview={(clip, progress) => preview(clip, progress, 0)} onStop={stopPreview} onCancel={() => { stopPreview(); setDraft(null); }} />}
          </>}
          {!object?.video && tab === 'object' && <>
            {object.camera && api && <CameraControls api={api} id={object.id} manual={cameraViews.views[object.id]} onChange={view => cameraViews.setView(object.id, view)} />}<ObjectSettingsPanel api={api} object={object} />
            <label><input type="checkbox" checked={applyObjects} onChange={event => setApplyObjects(event.target.checked)} /> Применять настройки объектов</label>
            <p>Это постоянные поправки к исходной сцене: XYZ — смещение, поворот — градусы, масштаб — множитель. Включите флажок, чтобы применять их. Анимации рассчитываются поверх этих значений. Выключение возвращает исходную сцену, сохраняя ваши настройки.</p>
            <ValuesEditor channels={channels} values={project.objects[targetId] ?? {}} onChange={values => change({ ...project, objects: { ...project.objects, [targetId]: values } })} />
            <button type="button" onClick={() => { const objects = { ...project.objects }; delete objects[targetId]; change({ ...project, objects }); }}>Сбросить объект</button>
          </>}
        </div></main></ResizableWorkspace>
      <footer aria-label="Действия со сценой"><SceneObjectTools api={api} /></footer>
    </section>}
  </div>{picking && <AnchorPicker anchors={project.anchors} onChoose={target => chooseTarget(target)} onCancel={() => { setPicking(null); setHighlight(null); }} />}<AnchorHighlight element={highlight} /></>, document.body);
}
