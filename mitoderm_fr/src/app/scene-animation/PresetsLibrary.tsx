import { useSceneFile } from './SceneFileContext';
import { useRef, useState } from 'react';
import { BUILTIN_PRESETS, PRESET_STORAGE_KEY, capturePreset, instantiatePreset, parsePresets, serializePresets, type AnimationPreset } from './presets';
import { uid, type AnimationClip, type SceneProject } from './model';

export function PresetsLibrary({ project, clip, targetId, onApply }: { project: SceneProject; clip?: AnimationClip; targetId?: string; onApply(project: SceneProject, clipId: string): void }) {
  const file = useSceneFile();
  const [library, setLibrary] = useState<{ presets: AnimationPreset[]; error: string }>(() => {
    if (file) return { presets: file.current().presetsV1 ?? [], error: '' };
    try { const json = localStorage.getItem(PRESET_STORAGE_KEY); return { presets: json ? parsePresets(json) : [], error: '' }; }
    catch { return { presets: [], error: 'Не удалось прочитать библиотеку. Сохранённые данные не изменены; доступен импорт JSON.' }; }
  });
  const [message, setMessage] = useState('');
  const [selected, setSelected] = useState(BUILTIN_PRESETS[0].id);
  const fileRef = useRef<HTMLInputElement>(null);
  const presets = [...BUILTIN_PRESETS, ...library.presets];
  const preset = presets.find(item => item.id === selected);
  function store(presets: AnimationPreset[]) {
    try {
      const json = serializePresets(presets);
      if (file) { file.updatePresets(presets); setLibrary({ presets, error: '' }); setMessage('Нажмите «Сохранить сцену», чтобы сохранить библиотеку в компоненте.'); return true; }
      localStorage.setItem(PRESET_STORAGE_KEY, json); setLibrary({ presets, error: '' });
      setMessage('Библиотека сохранена в этом браузере для всех сцен.'); return true;
    } catch (error) { setMessage(error instanceof Error ? `Не удалось сохранить: ${error.message}` : 'Не удалось сохранить библиотеку.'); return false; }
  }
  return <details className="scene-editor__presets" open>
    <summary>Хранилище пресетов</summary>
    <label>Пресет<select aria-label="Пресет из хранилища" value={selected} onChange={event => setSelected(event.target.value)}><optgroup label="Встроенные">{BUILTIN_PRESETS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup><optgroup label="Мои пресеты">{library.presets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup></select></label>
    {preset && <p>{preset.description}</p>}
    <div className="scene-editor__toolbar">
      <button type="button" disabled={!preset || !targetId} onClick={() => {
        if (!preset || !targetId) return;
        try { const next = instantiatePreset(project, preset, targetId); onApply(next, next.clips[project.clips.length].id); setMessage('Копия пресета добавлена в проект. Привязки перенесены; ручной предпросмотр выключен.'); }
        catch (error) { setMessage(error instanceof Error ? error.message : 'Не удалось добавить пресет.'); }
      }}>Добавить пресет в проект</button>
      <button type="button" disabled={!clip || !targetId || Boolean(library.error)} onClick={() => {
        if (!clip || !targetId) return;
        try { const saved = capturePreset(project, clip, targetId); if (store([...library.presets, saved])) setSelected(saved.id); }
        catch (error) { setMessage(error instanceof Error ? error.message : 'Не удалось создать пресет.'); }
      }}>Сохранить анимацию в пресеты</button>
      <button type="button" disabled={!library.presets.some(item => item.id === selected)} onClick={() => { if (store(library.presets.filter(item => item.id !== selected))) setSelected(BUILTIN_PRESETS[0].id); }}>Удалить мой пресет</button>
      <button type="button" disabled={!library.presets.length} onClick={() => {
        const url = URL.createObjectURL(new Blob([serializePresets(library.presets)], { type: 'application/json' }));
        const link = document.createElement('a'); link.href = url; link.download = 'animation-presets.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>Экспорт моих пресетов</button>
      <button type="button" onClick={() => fileRef.current?.click()}>Импорт пресетов</button>
      <input hidden ref={fileRef} type="file" accept=".json,application/json" aria-label="Импорт библиотеки пресетов" onChange={async event => {
        const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
        if (file.size > 2_000_000) { setMessage('Максимальный размер — 2 МБ.'); return; }
        try { const incoming = parsePresets(await file.text()).map(item => ({ ...item, id: uid() })); if (store([...library.presets, ...incoming]) && incoming.length) setSelected(incoming[0].id); }
        catch (error) { setMessage(error instanceof Error ? error.message : 'Ошибка импорта пресетов.'); }
      }} />
    </div>
    {(library.error || message) && <p role="status">{library.error || message}</p>}
    <small>{file ? 'Пресеты хранятся внутри сцены; экспорт JSON позволяет перенести их в другой компонент.' : 'Шаблоны общие для всех сцен в этом браузере.'} Добавление создаёт независимую копию; редактирование копии не меняет шаблон.</small>
  </details>;
}
