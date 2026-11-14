import type { SceneVideo } from './video/model';
import type { Property } from './model';
import type { SceneObjectDefinition } from './sceneObjects';

export type SettingValue = string | number | boolean;
export type ObjectSettings = Record<string, SettingValue>;
export type ObjectField = { key: string; label: string; channel?: Property } & (
  | { type: 'number'; min: number; max: number; step: number }
  | { type: 'boolean' | 'color' | 'text' }
  | { type: 'select'; options: { value: string; label: string }[] }
);
/** Base settings are absolute. Animation channels are evaluated temporarily by the bridge. */
export interface ObjectSettingsAdapter {
  fields: ObjectField[];
  read(): ObjectSettings;
  write(values: ObjectSettings): void;
}
export interface SceneSource { componentId: string; version: string; sourceFile: string }
export interface SceneObjectReference extends SceneSource {
  sceneId: string;
  objectId: string;
  name: string;
  channels: Property[];
  fields?: ObjectField[];
  settings?: ObjectSettings;
  definition?: SceneObjectDefinition;
  video?: SceneVideo | null;
}
export function validateSettings(fields: ObjectField[], values: ObjectSettings): ObjectSettings {
  const result: ObjectSettings = {};
  for (const [key, value] of Object.entries(values)) {
    const field = fields.find(item => item.key === key);
    if (!field) throw new Error(`Неизвестное свойство: ${key}`);
    const valid = field.type === 'number' ? typeof value === 'number' && Number.isFinite(value) && value >= field.min && value <= field.max
      : field.type === 'boolean' ? typeof value === 'boolean'
      : field.type === 'color' ? typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
      : field.type === 'select' ? field.options.some(option => option.value === value)
      : typeof value === 'string' && value.length <= 500;
    if (!valid) throw new Error(`Некорректное значение: ${field.label}`);
    result[key] = value;
  }
  return result;
}
