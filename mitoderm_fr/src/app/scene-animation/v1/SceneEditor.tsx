import { useEditorRuntime } from '../useEditorRuntime';
import { useSceneFile } from '../SceneFileContext';
import { CameraControls, useCameraViews } from '../CameraControls';
import { TransformToolbar } from '../TransformToolbar';
import type { GizmoMode } from '../viewportGizmo';
import { ResizableWorkspace } from '../ResizableWorkspace';
import { EditorLauncher, useEditorExtensions } from '../EditorExtensions';
import { ObjectSettingsPanel } from '../ObjectSettingsPanel';
import { SceneObjectTools } from '../SceneObjectTools';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useTextEditingEnabled } from '@app/versioning/EditingContext';
import { useEditorAuthenticated } from '@app/auth/useEditorAuthenticated';
import { clamp, emptyProject, parseProject, properties, sampleClip, uid, type AnimationClip, type Binding, type Property, type SceneProject, type Values } from '../model';
import type { SceneEditorAPI, SceneObjectInfo } from '../sceneBridge';
import '../SceneEditor.css';
import { NumberField } from '../NumberField';
import { ObjectTree, useSceneVisibility } from '../ObjectTree';
import { MotionControls } from '../MotionControls';
import { PresetsLibrary } from '../PresetsLibrary';
import { mergeInitialProject } from '../presets';

function ValuesEditor({ values, channels, onChange }: { values: Values; channels: Property[]; onChange(values: Values): void }) {
  return <div className="scene-editor__values">{channels.map(key => {
    const [label, min, max, step, fallback] = properties[key];
    return <div key={key} className="scene-editor__value"><label title="Включить переопределение параметра"><input type="checkbox" aria-label={`Изменять: ${label}`} checked={values[key] !== undefined} onChange={event => { const next = { ...values }; if (event.target.checked) next[key] = fallback; else delete next[key]; onChange(next); }} /></label>
      {values[key] === undefined ? <span className="scene-editor__muted">{label} · исходное</span> : <NumberField label={label} value={values[key]!} min={min} max={max} step={step} onChange={value => onChange({ ...values, [key]: value })} />}</div>;
  })}</div>;
}
export function SceneEditor({ api, storageKey = 'mitoderm:scene:v53', initialProject, initialProjectRevision, migrateInitialProject }: { api?: SceneEditorAPI; storageKey?: string; initialProject?: SceneProject; initialProjectRevision?: string; migrateInitialProject?: (project: SceneProject) => SceneProject }) {
  const editing = useTextEditingEnabled(), authenticated = useEditorAuthenticated();
  if (!editing || !authenticated) return null;
  return <Editor api={api} storageKey={storageKey} initialProject={initialProject} initialProjectRevision={initialProjectRevision} migrateInitialProject={migrateInitialProject} />;
}
function Editor({ api, storageKey, initialProject, initialProjectRevision, migrateInitialProject }: { api?: SceneEditorAPI; storageKey: string; initialProject?: SceneProject; initialProjectRevision?: string; migrateInitialProject?: (project: SceneProject) => SceneProject }) {
  const extensions = useEditorExtensions();
  const fileScene = useSceneFile();
  const [open, setOpen] = useState(false);
  useEditorRuntime(api, open);
  const visibility = useSceneVisibility(api, storageKey, open);
  const cameraViews = useCameraViews(api, storageKey, open);
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>('translate'), [canvasOnly, setCanvasOnly] = useState(false);
  const [project, setProject] = useState<SceneProject>(() => initialProject ?? emptyProject());
  const [saved, setSaved] = useState(JSON.stringify(initialProject ?? emptyProject()));
  const [status, setStatus] = useState('');
  // Browser saves are drafts. Loading/browsing one must not silently move the
  // authored camera, card or envelope before the user enables its overrides.
  const [applyObjectSettings, setApplyObjectSettings] = useState(false);
  const [backgroundTransparency, setBackgroundTransparency] = useState(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}:background-transparency`);
      if (saved !== null && saved.trim() !== '' && Number.isFinite(Number(saved))) return clamp(Number(saved), 0, 100);
    } catch { /* Keep the control usable when browser storage is unavailable. */ }
    return 4;
  });
  const [tab, setTab] = useState<'object' | 'animation' | 'anchors'>('object');
  const [targetId, setTarget] = useState('envelope'), [clipId, setClip] = useState(''), [frameIndex, setFrame] = useState(0);
  const [objects, setObjects] = useState<SceneObjectInfo[]>([]);
  const [progress, setProgress] = useState(0), [preview, setPreview] = useState(false), [playing, setPlaying] = useState(false);
  const [selector, setSelector] = useState(''), [anchorName, setAnchorName] = useState('');
  const [pageAnchors, setPageAnchors] = useState<{ selector: string; name: string }[]>([]);
  const history = useRef<{ undo: SceneProject[]; redo: SceneProject[] }>({ undo: [], redo: [] });
  const fileRef = useRef<HTMLInputElement>(null);
  const object = objects.find(object => object.id === targetId);
  const clip = project.clips.find(clip => clip.id === clipId);
  const frame = clip?.frames[Math.min(frameIndex, clip.frames.length - 1)];
  const dirty = JSON.stringify(project) !== saved;
  useEffect(() => {
    if (fileScene) { const loaded = fileScene.current().animations ?? initialProject ?? emptyProject(); setApplyObjectSettings(true); setProject(loaded); setSaved(JSON.stringify(loaded)); setClip(loaded.clips[0]?.id ?? ''); return; }
    setApplyObjectSettings(false);
    try {
      const json = localStorage.getItem(storageKey);
      let loaded = json ? parseProject(json) : initialProject ?? emptyProject();
      if (initialProject && initialProjectRevision && localStorage.getItem(`${storageKey}:initial-revision`) !== initialProjectRevision) {
        loaded = mergeInitialProject(migrateInitialProject ? migrateInitialProject(loaded) : loaded, initialProject);
        try {
          localStorage.setItem(storageKey, JSON.stringify(loaded));
          localStorage.setItem(`${storageKey}:initial-revision`, initialProjectRevision);
        } catch { setStatus('Пресет добавлен к текущему проекту, но браузер не позволил сохранить его автоматически. Используйте экспорт JSON.'); }
      }
      setProject(loaded); setSaved(JSON.stringify(loaded)); setClip(loaded.clips[0]?.id ?? '');
    } catch { setStatus('Не удалось прочитать сохранение. Можно импортировать JSON.'); }
  }, [storageKey, initialProject, initialProjectRevision, migrateInitialProject, fileScene?.initial]);
  useEffect(() => {
    if (!open) return;
    api?.setPlayback?.(null);
    api?.configure(applyObjectSettings ? project : { ...project, objects: initialProject?.objects ?? {} });
  }, [api, open, project, applyObjectSettings, initialProject]);
  useEffect(() => {
    if (!api || !open) return;
    const update = () => { const next = api.objects(); setObjects(next); setTarget(id => next.some(item => item.id === id) ? id : next[0]?.id ?? ''); };
    update(); return api.onObjectsChange?.(update);
  }, [api, open]);
  useEffect(() => {
    if (open && api && preview && clip && object) api.preview(clip.id, object.id, progress);
    else api?.clearPreview();
  }, [api, open, project, clipId, targetId, progress, preview, objects]);
  useEffect(() => api?.onEvent?.(() => { setPlaying(false); setPreview(false); setProgress(0); }), [api]);
  useEffect(() => {
    if (!playing || !clip) return;
    let request = 0;
    const start = performance.now() - progress * clip.duration;
    const tick = (now: number) => { const next = clamp((now - start) / clip.duration); setProgress(next); if (next < 1) request = requestAnimationFrame(tick); else setPlaying(false); };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [playing, clip?.id, clip?.duration]);
  useEffect(() => {
    api?.setGizmo?.(open && !object?.camera ? targetId : null, gizmoMode);
    return () => api?.setGizmo?.(null, gizmoMode);
  }, [api, open, targetId, object?.camera, gizmoMode]);
  useEffect(() => api?.onTransform?.((id, values) => {
    setApplyObjectSettings(true); setPreview(false); api.clearPreview();
    change({ ...project, objects: { ...project.objects, [id]: { ...project.objects[id], ...values } } });
    setStatus('Исходное положение изменено. Назначенные анимации остаются включёнными.');
  }), [api, project]);
  function change(next: SceneProject) {
    history.current.undo = [...history.current.undo.slice(-49), project]; history.current.redo = [];
    fileScene?.updateProject('1', next); setProject(next); setStatus(''); setPlaying(false);
  }
  function undo(redo = false) {
    const source = redo ? history.current.redo : history.current.undo, target = redo ? history.current.undo : history.current.redo;
    const next = source.pop(); if (!next) return; target.push(project); fileScene?.updateProject('1', next); setProject(next); setPlaying(false);
  }
  function updateClip(patch: Partial<AnimationClip>) { if (clip) change({ ...project, clips: project.clips.map(item => item.id === clip.id ? { ...item, ...patch } : item) }); }
  function newClip(copy = false) {
    const id = uid();
    const values = { x: 0, y: 0, z: 0, ...(applyObjectSettings ? project.objects : initialProject?.objects)?.[targetId] };
    const next: AnimationClip = copy && clip ? { ...structuredClone(clip), id, name: `${clip.name} · копия` } : { id, name: `Анимация ${project.clips.length + 1}`, duration: 1200, easing: 'smooth', frames: [{ at: 0, values }, { at: 1, values: { ...values, x: (values.x ?? 0) + 2 } }] };
    change({ ...project, clips: [...project.clips, next] }); setClip(id); setFrame(0); setProgress(0); setPreview(true); setTab('animation');
  }
  function bind(animationId = clipId, anchorId?: string) {
    if (!animationId || !object) return;
    change({ ...project, bindings: [...project.bindings, { id: uid(), clipId: animationId, targetId, driver: anchorId ? 'scroll' : 'event', source: anchorId ?? 'invitation:open', start: 0, end: 1, enabled: true, fromCurrent: true }] });
    setPreview(false);
  }
  function updateBinding(id: string, patch: Partial<Binding>) { change({ ...project, bindings: project.bindings.map(binding => binding.id === id ? { ...binding, ...patch } : binding) }); }
  function addAnchor(css = selector, name = anchorName) {
    try {
      if (!css.trim()) throw new Error('Укажите CSS-селектор якоря.');
      const element = document.querySelector(css);
      if (!element) throw new Error('Элемент не найден на странице. Проверьте селектор.');
      if (project.anchors.some(anchor => anchor.selector === css)) throw new Error('Этот якорь уже добавлен.');
      change({ ...project, anchors: [...project.anchors, { id: uid(), name: name.trim() || element.textContent?.trim().slice(0, 60) || css, selector: css }] }); setSelector(''); setAnchorName('');
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Некорректный селектор.'); }
  }
  function discover() {
    setPageAnchors([...document.querySelectorAll<HTMLElement>('h1[id], h2[id], h3[id], section[id], [data-scene-anchor]')].filter(element => !element.closest('.scene-editor')).map(element => ({
      selector: element.id ? `[id="${element.id.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"]` : `[data-scene-anchor="${(element.dataset.sceneAnchor ?? '').replaceAll('"', '\\"')}"]`, name: element.textContent?.trim().slice(0, 70) || element.id,
    })).slice(0, 100));
  }
  async function save() {
    if (fileScene) { try { await fileScene.save({ animations: project }); setSaved(JSON.stringify(project)); setStatus('Сцена сохранена в компоненте.'); } catch (error) { setStatus(String(error)); } return; }
    try { const json = JSON.stringify(parseProject(JSON.stringify(project))); localStorage.setItem(storageKey, json); setSaved(json); setStatus('Проект сохранён в этом браузере. Для переноса используйте JSON.'); }
    catch { setStatus('Не удалось сохранить проект. Проверьте данные или экспортируйте JSON.'); }
  }
  function download() {
    try {
      const json = JSON.stringify(parseProject(JSON.stringify(project)), null, 2);
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'scene-animations.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setStatus('Экспорт невозможен: проверьте настройки привязок.'); }
  }
  return createPortal(<div className="scene-editor" data-editor-tools dir="ltr" onKeyDown={event => { if (event.key === 'Escape') { setOpen(false); setPreview(false); setPlaying(false); api?.highlight(null); } }}>
    <EditorLauncher>

    <button className="scene-editor__toggle" type="button" aria-expanded={open} onClick={() => { setOpen(!open); if (open) { setPreview(false); setPlaying(false); api?.highlight(null); } }}>◈ Редактор 3D {dirty ? '•' : ''}</button>
    </EditorLauncher>
    {open && canvasOnly && <div className="scene-editor__canvas-toolbar"><strong>{object?.name}</strong><TransformToolbar mode={gizmoMode} onMode={setGizmoMode} compact onCompact={() => setCanvasOnly(false)} camera={object?.camera} /></div>}
    {open && !canvasOnly && <section className="scene-editor__panel" aria-label="Редактор анимаций 3D" style={{ '--scene-editor-bg-opacity': (100 - backgroundTransparency) / 100 } as CSSProperties}>
      <header>{extensions.versionControl}<div><strong>Сцена / Анимации</strong><small>Объекты → ключевые кадры → якоря</small></div><button type="button" aria-label="Закрыть редактор" onClick={() => { setOpen(false); setPreview(false); setPlaying(false); api?.highlight(null); }}>×</button></header>
      <label className="scene-editor__background-control">
        <span>Прозрачность фона</span>
        <input type="range" aria-label="Прозрачность фона редактора" min={0} max={100} step={1} value={backgroundTransparency} aria-valuetext={`${backgroundTransparency}%`} onChange={event => {
          const value = clamp(Number(event.target.value), 0, 100);
          setBackgroundTransparency(value);
          try { localStorage.setItem(`${storageKey}:background-transparency`, String(value)); } catch { /* The current preference still applies without persistence. */ }
        }} />
        <output aria-hidden="true">{backgroundTransparency}%</output>
      </label>
      <div className="scene-editor__toolbar"><button type="button" disabled={!history.current.undo.length} onClick={() => undo()}>↶ Отменить</button><button type="button" disabled={!history.current.redo.length} onClick={() => undo(true)}>↷ Повторить</button><button type="button" onClick={save}>Сохранить{dirty ? ' •' : ''}</button><button type="button" onClick={download}>Экспорт JSON</button><button type="button" onClick={() => fileRef.current?.click()}>Импорт</button>
        <input ref={fileRef} type="file" accept=".json,application/json" aria-label="Импорт проекта JSON" hidden onChange={async event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (file.size > 2_000_000) { setStatus('Максимальный размер — 2 МБ.'); return; } try { const next = parseProject(await file.text()); change(next); setClip(next.clips[0]?.id ?? ''); setFrame(0); setPreview(false); setStatus('Проект импортирован. Нажмите «Сохранить», чтобы оставить его в браузере.'); } catch (error) { setStatus(error instanceof Error ? error.message : 'Ошибка импорта.'); } }} />
      </div>
      {status && <p role="status">{status}</p>}
      <label className="scene-editor__object-settings"><span><input type="checkbox" checked={applyObjectSettings} onChange={event => { setPreview(false); setPlaying(false); setApplyObjectSettings(event.target.checked); }} /> Применять настройки объектов</span></label>
      {!applyObjectSettings && Object.values(project.objects).some(values => Object.keys(values).length > 0) && <p className="scene-editor__muted">Сохранённые настройки объектов отключены. Используется исходное положение сцены; привязки анимаций работают отдельно.</p>}
      {!api && <p>WebGL недоступен или сцена загружается. Предпросмотр появится после загрузки.</p>}
      <div className="scene-editor__viewport-tools"><TransformToolbar mode={gizmoMode} onMode={setGizmoMode} compact={false} onCompact={() => setCanvasOnly(true)} camera={object?.camera} /></div>
      <ResizableWorkspace storageKey={storageKey}>
        <aside aria-label="Объекты сцены"><strong>Объекты</strong><ObjectTree onGroup={api?.groupObjects ? (id, targetId) => { setPlaying(false); setPreview(false); api?.clearPreview(); return api.groupObjects!(id, targetId); } : undefined} onRenameGroup={api?.renameGroup} onReparent={api?.reparent ? (id, parentId) => { setPlaying(false); setPreview(false); api?.clearPreview(); api.reparent!(id, parentId); } : undefined} onRemove={api?.removeObject ? id => { setPlaying(false); setPreview(false); api.clearPreview(); api.highlight(null); if (visibility.solo === id) visibility.toggleSolo(id); api.removeObject!(id); } : undefined} objects={objects} selected={targetId} hidden={visibility.hidden} onToggle={visibility.toggle} canToggle={Boolean(api?.setHidden)} solo={visibility.solo} onSolo={visibility.toggleSolo} canSolo={Boolean(api?.setSolo)} onHighlight={id => api?.highlight(id)} onSelect={id => { setTarget(id); setPlaying(false); if (objects.find(item => item.id === id)?.camera) setTab('object'); }} /></aside>
        <main><div className="scene-editor__tabs" role="tablist" aria-label="Раздел редактора">{([['object', 'Объект'], ['animation', 'Анимации'], ['anchors', 'Якоря']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
          <div className="scene-editor__content" role="tabpanel">
            <p className="scene-editor__muted">{object?.name ?? 'Выберите объект'} · смещения XYZ, углы в градусах, масштаб ×</p>
            {tab === 'object' && object && <>{object.camera && api && <CameraControls api={api} id={object.id} manual={cameraViews.views[object.id]} onChange={view => cameraViews.setView(object.id, view)} />}<ObjectSettingsPanel api={api} object={object} /><p>Включите параметры, которые хотите изменить. Остальные следуют исходной сцене.</p><ValuesEditor channels={object.channels} values={project.objects[targetId] ?? {}} onChange={values => { setPreview(false); change({ ...project, objects: { ...project.objects, [targetId]: values } }); }} /><button type="button" onClick={() => { const next = { ...project.objects }; delete next[targetId]; change({ ...project, objects: next }); }}>Сбросить объект</button><button type="button" onClick={() => newClip()}>Создать анимацию объекта</button></>}
            {tab === 'animation' && <>
              <PresetsLibrary project={project} clip={clip} targetId={object?.id} onApply={(next, id) => { change(next); setClip(id); setFrame(0); setProgress(0); setPreview(false); api?.clearPreview(); }} />
              <div className="scene-editor__toolbar"><button type="button" disabled={!object} onClick={() => newClip()}>＋ Новая анимация</button><button type="button" disabled={!clip} onClick={() => newClip(true)}>Копировать</button></div>
              <label>Библиотека<select aria-label="Библиотека анимаций" value={clipId} onChange={event => { setClip(event.target.value); setFrame(0); setPlaying(false); setPreview(false); }}><option value="">Выберите анимацию</option>{project.clips.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
              {clip && <><label>Название<input aria-label="Название анимации" maxLength={120} value={clip.name} onChange={event => updateClip({ name: event.target.value })} /></label><div className="scene-editor__row"><NumberField label="Длительность, мс" value={clip.duration} min={16} max={600000} step={50} onChange={duration => updateClip({ duration })} /></div>
                <div className="scene-editor__transport"><button type="button" disabled={!api} onClick={() => { if (!playing && progress >= 1) setProgress(0); setPreview(true); setPlaying(!playing); }}>{playing ? 'Ⅱ Пауза' : '▶ Проиграть'}</button><button type="button" onClick={() => { setPlaying(false); setPreview(false); setProgress(0); }}>■ Завершить просмотр</button><output>{Math.round(progress * 100)}%</output><input type="range" aria-label="Прогресс предпросмотра" min={0} max={1} step={.001} value={progress} onChange={event => { setProgress(Number(event.target.value)); setPreview(true); setPlaying(false); }} /></div>
                <MotionControls clip={clip} onChange={patch => { updateClip(patch); setPreview(true); }} />
                <p>Ключевые кадры · выберите точку и задайте значения</p><div className="scene-editor__keyframes">{clip.frames.map((item, index) => <button key={index} type="button" aria-pressed={frame === item} onClick={() => { setFrame(index); setProgress(item.at); setPreview(true); setPlaying(false); }}>{Math.round(item.at * 100)}%</button>)}</div>
                <button type="button" disabled={clip.frames.length >= 100 || clip.frames.some(item => Math.abs(item.at - progress) < .001)} onClick={() => { const frames = [...clip.frames, { at: progress, values: sampleClip(clip, progress) }].sort((a, b) => a.at - b.at); updateClip({ frames }); setFrame(frames.findIndex(item => item.at === progress)); }}>＋ Кадр на {Math.round(progress * 100)}%</button>
                {frame && object && <><ValuesEditor channels={object.channels.filter(key => !(clip.path && ['x', 'y', 'z'].includes(key)) && !(clip.spin && key === `r${clip.spin.axis}`))} values={frame.values} onChange={values => { updateClip({ frames: clip.frames.map(item => item === frame ? { ...item, values } : item) }); setProgress(frame.at); setPreview(true); }} />{frame.at > 0 && frame.at < 1 && <button type="button" onClick={() => { updateClip({ frames: clip.frames.filter(item => item !== frame) }); setFrame(0); }}>Удалить кадр</button>}</>}
                <div className="scene-editor__toolbar"><button type="button" disabled={!object} onClick={() => bind()}>Привязать к {object?.name}</button><button type="button" onClick={() => { change({ ...project, clips: project.clips.filter(item => item.id !== clip.id), bindings: project.bindings.filter(binding => binding.clipId !== clip.id) }); setClip(''); setPreview(false); }}>Удалить анимацию</button></div>
              </>}
            </>}
            {tab === 'anchors' && <>
              <p>Перетащите анимацию из библиотеки на якорь. Она будет применена к выбранному объекту.</p><div className="scene-editor__library">{project.clips.map(item => <button type="button" draggable key={item.id} onDragStart={event => event.dataTransfer.setData('application/x-scene-clip', item.id)} onClick={() => setClip(item.id)} aria-pressed={clipId === item.id}>◈ {item.name}</button>)}</div>
              <button type="button" onClick={discover}>Найти заголовки и секции страницы</button>{pageAnchors.length > 0 && <label>Найденные якоря<select value="" onChange={event => { const item = pageAnchors.find(item => item.selector === event.target.value); if (item) addAnchor(item.selector, item.name); }}><option value="">Добавить якорь…</option>{pageAnchors.map((item, index) => <option key={index} value={item.selector}>{item.name}</option>)}</select></label>}
              <label>Название якоря<input value={anchorName} onChange={event => setAnchorName(event.target.value)} placeholder="Продукт 2" /></label><label>CSS-селектор<input value={selector} onChange={event => setSelector(event.target.value)} placeholder="#product-2" /></label><button type="button" onClick={() => addAnchor()}>Добавить якорь</button>
              <div className="scene-editor__anchor-track">{project.anchors.map(anchor => {
                let found = false; try { found = Boolean(document.querySelector(anchor.selector)); } catch { /* Display a missing anchor. */ }
                return <div className="scene-editor__anchor" key={anchor.id} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData('application/x-scene-clip'); if (project.clips.some(item => item.id === id)) bind(id, anchor.id); }}><strong>◆ {anchor.name}</strong><small>{anchor.selector}{!found ? ' · элемент не найден' : ''}</small>
                  <label>Начальный селектор<input value={anchor.selector} onChange={event => change({ ...project, anchors: project.anchors.map(item => item.id === anchor.id ? { ...item, selector: event.target.value } : item) })} /></label>
                  <label>Конечный селектор<input placeholder="footer (необязательно)" value={anchor.endSelector ?? ''} onChange={event => change({ ...project, anchors: project.anchors.map(item => item.id === anchor.id ? { ...item, endSelector: event.target.value || undefined, pin: event.target.value ? item.pin : false } : item) })} /></label>
                  {anchor.endSelector && <>
                    <small>{(() => { try { return document.querySelector(anchor.endSelector) ? 'Диапазон между двумя элементами' : 'Конечный элемент не найден'; } catch { return 'Некорректный конечный селектор'; } })()}</small>
                    <NumberField label="Начало: высота окна, %" value={(anchor.startViewport ?? 0) * 100} min={0} max={100} step={1} onChange={value => change({ ...project, anchors: project.anchors.map(item => item.id === anchor.id ? { ...item, startViewport: value / 100 } : item) })} />
                    <NumberField label="Конец: высота окна, %" value={(anchor.endViewport ?? 1) * 100} min={0} max={100} step={1} onChange={value => change({ ...project, anchors: project.anchors.map(item => item.id === anchor.id ? { ...item, endViewport: value / 100 } : item) })} />
                    <label><input type="checkbox" checked={anchor.pin ?? false} onChange={event => change({ ...project, anchors: project.anchors.map(item => item.id === anchor.id ? { ...item, pin: event.target.checked } : item) })} /> Удерживать объекты на экране</label>
                  </>}<div className="scene-editor__anchor-clips">{project.bindings.filter(binding => binding.source === anchor.id).map(binding => <span key={binding.id}>{project.clips.find(item => item.id === binding.clipId)?.name} → {objects.find(item => item.id === binding.targetId)?.name ?? binding.targetId}</span>)}</div><button type="button" disabled={!clip || !object} onClick={() => bind(clipId, anchor.id)}>＋ Назначить выбранную анимацию</button><button type="button" onClick={() => change({ ...project, anchors: project.anchors.filter(item => item.id !== anchor.id), bindings: project.bindings.filter(binding => !(['scroll', 'enter'].includes(binding.driver) && binding.source === anchor.id)) })}>Удалить якорь</button></div>;
              })}</div><p className="scene-editor__muted">0%: верх якоря у нижнего края окна. 100%: низ якоря у верхнего края. Для диапазона с конечным селектором задаются две отдельные точки окна: 0% — верх, 100% — низ. Диапазон можно сузить в привязке.</p>
            </>}
            {tab !== 'object' && <div className="scene-editor__bindings"><h3>Привязки</h3>{project.bindings.length === 0 && <p>Выберите анимацию и назначьте её объекту или якорю.</p>}{project.bindings.map(binding => <div key={binding.id} className="scene-editor__binding"><strong>{project.clips.find(item => item.id === binding.clipId)?.name}</strong><label><input type="checkbox" checked={binding.enabled} onChange={event => updateBinding(binding.id, { enabled: event.target.checked })} /> Активна</label>
              <label>Объект<select value={binding.targetId} onChange={event => updateBinding(binding.id, { targetId: event.target.value })}>{!objects.some(item => item.id === binding.targetId) && <option value={binding.targetId}>Не найден: {binding.targetId}</option>}{objects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
              <label>Источник<select value={binding.driver} onChange={event => { const driver = event.target.value as Binding['driver']; updateBinding(binding.id, { driver, source: ['scroll', 'enter'].includes(driver) ? project.anchors[0]?.id ?? '' : driver === 'event' ? 'invitation:open' : 'upload' }); }}><option value="event">Событие</option><option value="progress">Внешний прогресс 0–1</option><option value="scroll" disabled={!project.anchors.length}>Прокрутка якоря</option><option value="enter" disabled={!project.anchors.length}>Появление якоря</option></select></label>
              {['scroll', 'enter'].includes(binding.driver) ? <label>Якорь<select value={binding.source} onChange={event => updateBinding(binding.id, { source: event.target.value })}>{project.anchors.map(anchor => <option key={anchor.id} value={anchor.id}>{anchor.name}</option>)}</select></label> : <label>Имя источника<input value={binding.source} onChange={event => updateBinding(binding.id, { source: event.target.value })} /></label>}
              {binding.driver !== 'event' && <div className="scene-editor__row"><NumberField label="Начало, %" value={binding.start * 100} min={0} max={binding.end * 100 - 1} step={1} onChange={value => updateBinding(binding.id, { start: value / 100 })} /><NumberField label="Конец, %" value={binding.end * 100} min={binding.start * 100 + 1} max={100} step={1} onChange={value => updateBinding(binding.id, { end: value / 100 })} /></div>}
              {['event', 'enter'].includes(binding.driver) && <label><input type="checkbox" disabled={Boolean(project.clips.find(item => item.id === binding.clipId)?.path || project.clips.find(item => item.id === binding.clipId)?.spin)} checked={Boolean(binding.fromCurrent && !project.clips.find(item => item.id === binding.clipId)?.path && !project.clips.find(item => item.id === binding.clipId)?.spin)} onChange={event => updateBinding(binding.id, { fromCurrent: event.target.checked })} /> Начинать из текущего положения (для ключевых кадров)</label>}
              {binding.driver === 'event' && <button type="button" onClick={() => { setPreview(false); api?.clearPreview(); api?.emit(binding.source); }}>Запустить событие</button>}
              {binding.driver === 'progress' && <label>Тестовый прогресс<input type="range" min={0} max={1} step={.001} defaultValue={0} onChange={event => { setPreview(false); api?.clearPreview(); api?.setProgress(binding.source, Number(event.target.value)); }} /></label>}
              <button type="button" onClick={() => change({ ...project, bindings: project.bindings.filter(item => item.id !== binding.id) })}>Удалить привязку</button>
            </div>)}</div>}
          </div>
        </main>
      </ResizableWorkspace>
      <footer aria-label="Действия со сценой"><SceneObjectTools api={api} /></footer>
    </section>}
  </div>, document.body);
}
