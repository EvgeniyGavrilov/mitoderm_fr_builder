import { validateSettings, type ObjectField } from './objectSchema';

export const objectKinds = { vial: 'Флакон V-TECH', box: 'Куб', sphere: 'Сфера', plane: 'Плоскость', torus: 'Кольцо', cylinder: 'Цилиндр', text: 'Объёмный текст', group: 'Группа', light: 'Точечный свет' } as const;
export type ObjectKind = keyof typeof objectKinds;
export interface SceneObjectDefinition {
  id: string; name: string; kind: ObjectKind;
  settings: { [key: string]: string | number | boolean };
}
const number = (key: string, label: string, min: number, max: number, step = .1): ObjectField => ({ key, label, type: 'number', min, max, step });
export const assetFields = (kind: ObjectKind): ObjectField[] => kind === 'vial' ? [
  number('x','Исходная позиция X',-100,100),number('y','Исходная позиция Y',-100,100),number('z','Исходная позиция Z',-100,100),
  number('rx','Поворот X',-360,360,1),number('ry','Поворот Y',-360,360,1),number('rz','Поворот Z',-360,360,1),
  number('size','Размер',.01,30,.01),
  {key:'color',label:'Оттенок стекла',type:'color'},
  {key:'labelColor',label:'Цвет наклейки',type:'color'}, {key:'labelVisible',label:'Показывать наклейку',type:'boolean'},
  number('transmission','Пропускание света',0,1,.01),number('roughness','Шероховатость стекла',0,1,.01),
] : [
  number('x', 'Исходная позиция X', -100, 100), number('y', 'Исходная позиция Y', -100, 100), number('z', 'Исходная позиция Z', -100, 100),
  ...(kind === 'group' ? [] : [{ key: 'color', label: 'Цвет', type: 'color' } as ObjectField]),
  ...(kind === 'light' ? [number('intensity', 'Исходная интенсивность', 0, 5000)] : kind === 'group' ? [] : [number('size', 'Размер геометрии', .01, 30), number('roughness', 'Исходная шероховатость', 0, 1, .01), number('metalness', 'Исходная металличность', 0, 1, .01)]),
  ...(kind === 'text' ? [{ key: 'text', label: 'Текст', type: 'text' } as ObjectField, number('depth', 'Глубина букв', .01, 5, .01)] : []),
];
export function parseSceneObjects(input: unknown): SceneObjectDefinition[] {
  if (!Array.isArray(input) || input.length > 200) throw new Error('В сцене допускается до 200 добавленных объектов.');
  const ids = new Set<string>();
  return input.map(item => {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !/^asset-[a-zA-Z0-9-]+$/.test(item.id) || ids.has(item.id)
      || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 120 || !Object.hasOwn(objectKinds, item.kind)
      || item.parentId !== undefined
      || !item.settings || typeof item.settings !== 'object' || Array.isArray(item.settings)) throw new Error('Некорректное описание 3D-объекта.');
    ids.add(item.id);
    return { id: item.id, name: item.name, kind: item.kind, settings: validateSettings(assetFields(item.kind), item.settings) };
  });
}
