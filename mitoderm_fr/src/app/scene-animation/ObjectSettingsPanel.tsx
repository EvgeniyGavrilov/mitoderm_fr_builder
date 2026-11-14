import { useState } from 'react';
import type { SceneEditorAPI, SceneObjectInfo } from './sceneBridge';
import { useEditorExtensions } from './EditorExtensions';
import { NumberField } from './NumberField';

export function ObjectSettingsPanel({ api, object }: { api?: SceneEditorAPI; object?: SceneObjectInfo }) {
  const extensions = useEditorExtensions();
  const [, update] = useState(0);
  const [error, setError] = useState('');
  if (!object) return null;
  const custom = extensions.renderObjectSettings?.(object.id);
  if (custom) return <div className="scene-editor__base-settings">{custom}</div>;
  if (!object.fields?.length || !api?.readSettings || !api.writeSettings) return null;
  const values = api.readSettings(object.id);
  const write = (key: string, value: string | number | boolean) => {
    try { api.writeSettings!(object.id, { [key]: value }); setError(''); update(n => n + 1); }
    catch (cause) { setError(String(cause)); }
  };
  return <fieldset><legend>Исходные свойства объекта</legend>
    {object.copyable && api.duplicateObject && <button type="button" onClick={() => { try { api.duplicateObject!(object.id); setError(''); } catch (cause) { setError(String(cause)); } }}>Копировать флакон</button>}
    {object.fields.map(field => field.type === 'number' ? <NumberField key={field.key} label={field.label} value={Number(values[field.key])} min={field.min} max={field.max} step={field.step} onChange={value => write(field.key, value)} />
      : <label key={field.key}>{field.label}{field.type === 'select' ? <select value={String(values[field.key])} onChange={event => write(field.key, event.target.value)}>{field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
        : field.type === 'boolean' ? <input type="checkbox" checked={Boolean(values[field.key])} onChange={event => write(field.key, event.target.checked)} />
        : <input type={field.type} value={String(values[field.key] ?? '')} maxLength={500} onChange={event => write(field.key, event.target.value)} />}</label>)}
    {error && <p role="alert">{error}</p>}
  </fieldset>;
}
