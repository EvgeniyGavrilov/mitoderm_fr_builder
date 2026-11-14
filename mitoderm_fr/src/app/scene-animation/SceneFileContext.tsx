import { collectLegacyDrafts, migrateLegacyDrafts, clearMigratedDrafts } from './legacySceneMigration';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { readSceneDefinition, type SceneRevision } from './sceneDocument';
import type { SceneEditorAPI } from './sceneBridge';
import type { SceneSource } from './objectSchema';
import { applySceneFile, updatePageRuntime, mergeSceneFile, saveSceneFile, sceneSnapshot } from './sceneFile';
import type { SceneProject } from './model';
import type { TimelineProject } from './v2/model';
import type { CameraView } from './cameraView';

interface SceneFileSession {
  initial: SceneRevision;
  current(): SceneRevision;
  updateProject(version: '1' | '2', project: SceneProject | TimelineProject): void;
  setHidden(ids: string[]): void;
  setCamera(id: string, view: CameraView | null): void;
  save(patch?: Partial<SceneRevision>): Promise<void>;
  version: '1' | '2'; setVersion(version: '1' | '2'): void;
  updatePresets(presets: NonNullable<SceneRevision['presetsV1']>): void;
  controls: ReactNode;
}
const Context = createContext<SceneFileSession | null>(null);
export const useSceneFile = () => useContext(Context);
export function SceneFileProvider({ document, source, api, storageKey = '', children }: { document: unknown; source: SceneSource; storageKey?: string; api?: SceneEditorAPI; children: ReactNode }) {
  const [initial, setInitial] = useState(() => readSceneDefinition(document));
  const draft = useRef(initial), expected = useRef(document), pending = useRef(false);
  const [runtimeEnabled, setRuntimeEnabled] = useState(initial.runtimeEnabled ?? true);
  const [version, setVersionState] = useState<'1' | '2'>(initial.editorVersion ?? '2');
  const [status, setStatus] = useState(''), [busy, setBusy] = useState(false), [generation, setGeneration] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (expected.current === document) return;
    const next = readSceneDefinition(document); expected.current = document; draft.current = next; setInitial(next); setRuntimeEnabled(next.runtimeEnabled ?? true); setVersionState(next.editorVersion ?? '2'); setGeneration(n => n + 1);
  }, [document]);
  useEffect(() => {
    if (!api || pending.current) return;
    let drafts;
    try { drafts = collectLegacyDrafts(localStorage, source, storageKey); } catch { return; }
    if (!drafts.length) return;
    pending.current = true; setBusy(true);
    const before = expected.current;
    void (async () => {
      try {
        const next = migrateLegacyDrafts(before, drafts, storageKey);
        const saved = await saveSceneFile(source, next, before);
        if (mounted.current && expected.current === before) {
          pending.current = false;
          if (JSON.stringify(readSceneDefinition(saved)) !== JSON.stringify(readSceneDefinition(before))) {
            replace(readSceneDefinition(saved));
            updatePageRuntime(api, readSceneDefinition(saved));
          }
          expected.current = saved; setStatus('Старые данные перенесены в scene.json. Сохранённый файл имеет приоритет; прежние черновики находятся в legacyDrafts.'); }
        clearMigratedDrafts(localStorage, drafts);
      } catch (error) {
        if (mounted.current) setStatus(`Не удалось перенести старые данные: ${error instanceof Error ? error.message : error}. Копия в браузере сохранена.`);
      } finally { pending.current = false; if (mounted.current) setBusy(false); }
    })();
  }, [api, source.componentId, source.version, storageKey]);

  async function save(patch: Partial<SceneRevision> = {}) {
    if (pending.current) throw new Error('Дождитесь окончания сохранения.');
    pending.current = true; setBusy(true);
    try {
      const next = sceneSnapshot(api, { ...draft.current, ...patch, editorVersion: version, runtimeEnabled });
      const value = mergeSceneFile(expected.current, next);
      const saved = await saveSceneFile(source, value, expected.current);
      expected.current = saved; draft.current = next; updatePageRuntime(api, next); setStatus('Сцена сохранена в scene.json компонента.');
    } catch (error) { setStatus(error instanceof Error ? error.message : String(error)); throw error; }
    finally { pending.current = false; setBusy(false); }
  }
  function replace(revision: SceneRevision) {
    if (pending.current) throw new Error('Дождитесь окончания сохранения.');
    const checked = readSceneDefinition({ ...revision, version: 2 });
    if (api) {
      const previous = sceneSnapshot(api, draft.current);
      const apply = (value: SceneRevision) => {
        api.clearPreview(); api.resetHierarchy?.();
        for (const current of api.addedObjects?.() ?? []) api.removeObject?.(current.id);
        for (const id of Object.keys(api.cameraViews?.() ?? {})) api.setCameraView?.(id, null);
        applySceneFile(api, value, source);
      };
      try { apply(checked); } catch (error) { apply(previous); throw error; }
    }
    draft.current = checked; setInitial(checked); setRuntimeEnabled(checked.runtimeEnabled ?? true); setVersionState(checked.editorVersion ?? '2'); setGeneration(n => n + 1);
    setStatus('Данные перенесены в редактор. Нажмите «Сохранить сцену», чтобы записать их в компонент.');
  }
  const controls = <div className="scene-editor__file-tools">
    <div className="scene-editor__file-actions">
    <button type="button" disabled={busy} onClick={() => { void save().catch(() => {}); }}>{busy ? 'Сохранение…' : 'Сохранить сцену'}</button>
    <button type="button" onClick={() => {
      const value = mergeSceneFile(expected.current, sceneSnapshot(api, { ...draft.current, editorVersion: version, runtimeEnabled }));
      const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })); const a = window.document.createElement('a'); a.href = url; a.download = 'scene.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}>Экспорт сцены JSON</button>
    <button type="button" disabled={busy} onClick={() => input.current?.click()}>Импорт сцены JSON</button>
    <input ref={input} hidden type="file" accept="application/json,.json" aria-label="Импорт всей сцены" onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
      try { if (file.size > 2_000_000) throw new Error('Максимум 2 МБ.'); replace(readSceneDefinition(JSON.parse(await file.text()))); } catch (error) { setStatus(String(error)); }
    }} />

    </div>
    <label className="scene-editor__runtime-setting"><input type="checkbox" checked={runtimeEnabled} onChange={e => { setRuntimeEnabled(e.target.checked); draft.current.runtimeEnabled = e.target.checked; }} /> Воспроизводить сцену на странице</label>
    <small className="scene-editor__file-source">Источник: {source.componentId}/{source.version}/scene.json</small>
    {status && <p role="status">{status}</p>}
  </div>;
  return <Context.Provider value={{ initial, setHidden(ids) { draft.current.hiddenObjects = ids; }, current: () => draft.current, version, updatePresets(presets) { draft.current.presetsV1 = presets; }, setVersion(next) { setVersionState(next); draft.current.editorVersion = next; }, updateProject(version, project) { draft.current = { ...draft.current, ...(version === '1' ? { animations: project as SceneProject } : { timeline: project as TimelineProject }) }; }, setCamera(id, view) { const next = { ...draft.current.cameraViews }; if (view) next[id] = view; else delete next[id]; draft.current.cameraViews = next; }, save, controls }}><div key={generation} style={{ display: 'contents' }}>{children}</div></Context.Provider>;
}
