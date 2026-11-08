import type { ObjectField, ObjectSettings } from '@app/scene-animation/objectSchema';
import { properties, type Property } from '@app/scene-animation/model';

const numeric = (key: string, channel: Property): ObjectField => {
  const [label, min, max, step] = properties[channel];
  return { key, channel, label, type: 'number', min, max, step };
};
export const textFields: ObjectField[] = [
  numeric('intensity', 'textIntensity'), numeric('glow', 'glow'), numeric('diffusion', 'diffusion'), numeric('distortion', 'distortion'), numeric('fontSize', 'fontSize'),
  numeric('positionX', 'textX'), numeric('positionY', 'textY'), numeric('positionZ', 'textZ'),
  numeric('colorRed', 'textRed'), numeric('colorGreen', 'textGreen'), numeric('colorBlue', 'textBlue'),
  { key: 'extraLight', label: 'Дополнительный свет', type: 'boolean', channel: 'extraLight' },
  { key: 'filamentLighting', label: 'Свет нити', type: 'boolean', channel: 'filamentLighting' },
  { key: 'color', label: 'Цвет текста', type: 'color' },
  { key: 'letterCase', label: 'Регистр', type: 'select', options: [{ value: 'upper', label: 'WELCOME' }, { value: 'lower', label: 'welcome' }, { value: 'title', label: 'Welcome' }] },
];
export function textColorChannels(color: string) {
  return Object.fromEntries(['colorRed', 'colorGreen', 'colorBlue'].map((key, index) => [key, parseInt(color.slice(1 + index * 2, 3 + index * 2), 16) / 255]));
}
export function patchedTextColor(color: string, patch: ObjectSettings) {
  const values = { ...textColorChannels(typeof patch.color === 'string' ? patch.color : color), ...patch };
  return `#${['colorRed', 'colorGreen', 'colorBlue'].map(key => Math.round(Math.max(0, Math.min(1, Number(values[key]))) * 255).toString(16).padStart(2, '0')).join('')}`;
}
export const lightFields: ObjectField[] = [
  numeric('azimuth', 'azimuth'), numeric('elevation', 'elevation'), numeric('distance', 'lightDistance'),
  numeric('targetX', 'targetX'), numeric('targetY', 'targetY'), numeric('targetZ', 'targetZ'),
  { ...numeric('intensity', 'intensity'), max: 600 }, numeric('beam', 'beam'), numeric('softness', 'softness'),
  { key: 'color', label: 'Цвет света', type: 'color' },
];
