import { useSceneFile } from './SceneFileContext';
import { Fragment, useEffect, useId, useState, type DragEvent } from 'react';
import { Anchor, Eye, Bot, Link, Trash2, Folder, Film } from 'lucide-react';
import type { SceneEditorAPI, SceneObjectInfo } from './sceneBridge';
import type { VideoAnchor } from './video/model';
import { useEditorExtensions } from './EditorExtensions';
import { isSceneDescendant } from './sceneTree';

export function useSceneVisibility(api: SceneEditorAPI | undefined, storageKey: string, active = true) {
  const file = useSceneFile();
  const key = `${storageKey}:hidden-objects`;
  const [hidden, setHidden] = useState<string[]>([]);
  const [solo, setSolo] = useState<string | null>(null);
  useEffect(() => {
    try {
      const saved: unknown = file ? file.current().hiddenObjects ?? [] : JSON.parse(localStorage.getItem(key) ?? '[]');
      setHidden(Array.isArray(saved) && saved.every(id => typeof id === 'string') ? [...new Set(saved)] : []);
    } catch { setHidden([]); }
  }, [key, file?.initial]);
  useEffect(() => { if (active) api?.setHidden?.(hidden); }, [api, active, hidden]);
  useEffect(() => { if (active) api?.setSolo?.(solo); }, [api, active, solo]);
  useEffect(() => { setSolo(null); }, [key]);
  useEffect(() => () => { if (api?.editSession) return; api?.setSolo?.(null); api?.setHidden?.(file?.initial.hiddenObjects ?? []); }, [api]);
  function toggle(id: string) {
    const next = hidden.includes(id) ? hidden.filter(value => value !== id) : [...hidden, id];
    setHidden(next);
    try { if (file) file.setHidden(next); else localStorage.setItem(key, JSON.stringify(next)); } catch { /* Keep the current session usable. */ }
  }
  return { hidden, toggle, solo, toggleSolo: (id: string) => setSolo(current => current === id ? null : id) };
}

export function ObjectTree({ objects, selected, hidden, onToggle, onSelect, onHighlight, canToggle, solo, onSolo, canSolo, animated = [], inactive = [], onRemove, onReparent, onGroup, onRenameGroup, videoAnchors = [], selectedAnchor = null, onSelectAnchor }: {
  inactive?: string[]; objects: SceneObjectInfo[]; selected: string; hidden: string[]; animated?: string[]; canToggle: boolean;
  solo: string | null; onSolo(id: string): void; canSolo: boolean;
  onToggle(id: string): void; onSelect(id: string): void; onHighlight(id: string | null): void;
  onRemove?(id: string): void;
  onReparent?(id: string, parentId: string | null): void;
  onGroup?(id: string, targetId: string): string;
  onRenameGroup?(id: string, name: string): void;
  videoAnchors?: VideoAnchor[]; selectedAnchor?: string | null; onSelectAnchor?(id: string): void;
}) {
  const { source, sceneId, objectContext } = useEditorExtensions();
  const treeId = useId(), [dropTarget, setDropTarget] = useState<string | null>(null), [error, setError] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const dragType = 'application/x-mitoderm-scene-object';
  function drop(event: DragEvent, parentId: string | null, group = false) {
    event.preventDefault(); event.stopPropagation(); setDropTarget(null);
    try {
      const data = JSON.parse(event.dataTransfer.getData(dragType));
      if (data.tree !== treeId || !objects.some(item => item.id === data.id)) return;
      if (group && parentId && onGroup) {
        const id = onGroup(data.id, parentId); onSelect(id); setEditing({ id, name: 'Новая группа' });
      } else onReparent?.(data.id, parentId);
      setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось переместить объект.'); }
  }
  function dragOver(event: DragEvent, key: string) {
    if (!event.dataTransfer.types.includes(dragType)) return;
    event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move'; setDropTarget(key);
  }
  function saveName() {
    if (!editing) return;
    try {
      onRenameGroup?.(editing.id, editing.name.trim() || objects.find(item => item.id === editing.id)?.name || 'Новая группа');
      setEditing(null); setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось сохранить имя.'); }
  }
  return <div className="scene-editor__objects" onMouseLeave={() => onHighlight(null)}>
    {onReparent && <div title="Перетащите сюда, чтобы вынести объект из родительской ветки" className={`scene-editor__group-drop${dropTarget === 'root' ? ' scene-editor__group-drop--active' : ''}`} onDragOver={event => { if (event.dataTransfer.types.includes(dragType)) { event.preventDefault(); setDropTarget('root'); } }} onDragLeave={() => setDropTarget(null)} onDrop={event => drop(event, null)}>Корень сцены</div>}
    {objects.map(item => {
    const ownHidden = hidden.includes(item.id);
    const inherited = hidden.some(id => isSceneDescendant(item.id, id, objects));
    const masked = ownHidden || inherited;
    const muted = inactive.includes(item.id) || (solo ? !(item.id === solo || isSceneDescendant(item.id, solo, objects)) : masked);
    return <Fragment key={item.id}>
      <div data-scene-object-id={item.id} className={`scene-editor__object-row${muted ? ' scene-editor__object-row--hidden' : ''}`} style={{ paddingInlineStart: item.depth * 12 }}>
        <span className={`scene-editor__icon-drop${dropTarget === `group:${item.id}` ? ' scene-editor__group-drop--active' : ''}`}
          title="Перетащите сюда объект, чтобы создать общую группу"
          onDragOver={event => { if (onGroup && !item.video) dragOver(event, `group:${item.id}`); }} onDragLeave={() => setDropTarget(null)} onDrop={event => { if (onGroup && !item.video) drop(event, item.id, true); }}>
          <button type="button" className={`scene-editor__visibility${masked ? ' scene-editor__visibility--masked' : ''}`} aria-label={`${ownHidden ? 'Показать' : 'Скрыть'} ${item.name}`} aria-pressed={ownHidden}
            disabled={!canToggle || inherited} title={inherited ? 'Скрыто родительской веткой. Перетащите сюда объект для создания группы.' : 'Нажатие: видимость ветки. Перетаскивание: создать группу.'}
            onClick={() => onToggle(item.id)}><span aria-hidden="true">{masked ? '×' : item.group ? <Folder size={15} /> : item.video ? <Film size={15} /> : '↳'}</span></button>
        </span>
        {editing?.id === item.id ? <input className="scene-editor__group-name" aria-label="Название группы" autoFocus maxLength={120} value={editing.name}
          onFocus={event => event.target.select()} onChange={event => setEditing({ id: item.id, name: event.target.value })}
          onBlur={saveName} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); saveName(); } if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setEditing(null); } }} /> :
        <button type="button" className={`scene-editor__object-select${dropTarget === `nest:${item.id}` ? ' scene-editor__group-drop--active' : ''}`} aria-label={item.name} aria-pressed={selected === item.id}
          title="Перетащите сюда объект, чтобы вложить его в эту ветку"
          onDragOver={event => { if (onReparent && !item.video) dragOver(event, `nest:${item.id}`); }} onDragLeave={() => setDropTarget(null)} onDrop={event => { if (onReparent && !item.video) drop(event, item.id); }}
          draggable={Boolean(onReparent) && !item.video} onDragStart={event => { event.dataTransfer.setData(dragType, JSON.stringify({ tree: treeId, id: item.id })); event.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => setDropTarget(null)}
          onMouseEnter={() => onHighlight(muted ? null : item.id)} onFocus={() => onHighlight(muted ? null : item.id)} onBlur={() => onHighlight(null)}
          onDoubleClick={() => { if (item.added && item.group && onRenameGroup) setEditing({ id: item.id, name: item.name }); }}
          onClick={() => onSelect(item.id)}>{item.name}{animated.includes(item.id) ? ' ●' : ''}</button>}
        <button type="button" className="scene-editor__solo" aria-label={solo === item.id ? `Завершить просмотр: ${item.name}` : `Смотреть только: ${item.name}`} aria-pressed={solo === item.id}
          disabled={!canSolo || item.video} title={solo === item.id ? 'Вернуться к видимости дерева' : 'Показать только эту ветку, даже если она скрыта крестиком'} onClick={() => onSolo(item.id)}><Eye size={15} aria-hidden="true" /></button>
        {source && <>
          <button type="button" className="scene-editor__object-action" aria-label={`Ссылка на объект: ${item.name}`} title="Скопировать ссылку для агента" onClick={() => {
            const value = `scene://${encodeURIComponent(sceneId ?? `${source.componentId}/${source.version}`)}/${encodeURIComponent(item.id)}\n${item.sourceFile ?? source.sourceFile}`;
            void navigator.clipboard?.writeText(value).catch(() => {});
          }}><Link size={14} aria-hidden="true" /></button>
          <button type="button" className="scene-editor__object-action" aria-label={`Обсудить с агентом: ${item.name}`} title="Изменить объект через чат" onClick={() => window.dispatchEvent(new CustomEvent('mitoderm-agent-open', { detail: {
            componentId: source.componentId, version: source.version,
            sceneObject: { ...source, sourceFile: item.sourceFile ?? source.sourceFile, sceneId: sceneId ?? `${source.componentId}/${source.version}`, objectId: item.id, name: item.name, channels: item.channels, fields: item.fields, ...objectContext?.(item.id) },
          } }))}><Bot size={14} aria-hidden="true" /></button>
        </>}
        {item.added && onRemove && <button type="button" className="scene-editor__object-action scene-editor__object-delete" aria-label={`Удалить объект: ${item.name}`} title="Удалить объект со сцены" onClick={() => onRemove(item.id)}><Trash2 size={14} aria-hidden="true" /></button>}
      </div>
      {item.video && videoAnchors.map((anchor, index) => <div key={anchor.id} data-scene-video-anchor-id={anchor.id} className={`scene-editor__object-row scene-editor__object-row--anchor${muted ? ' scene-editor__object-row--hidden' : ''}`} style={{ paddingInlineStart: (item.depth + 1) * 12 }}>
        <span className="scene-editor__anchor-icon" aria-hidden="true"><Anchor size={13} /></span>
        <button type="button" className="scene-editor__object-select scene-editor__anchor-select" aria-label={`Якорь видео ${index + 1}: ${anchor.name}`} aria-pressed={selectedAnchor === anchor.id} title={`${anchor.name} · ${anchor.time} с`} onClick={() => onSelectAnchor?.(anchor.id)}><span>{anchor.name}</span><small>{anchor.time} с</small></button>
      </div>)}
    </Fragment>;
  })}{error && <p role="alert">{error}</p>}</div>;
}
