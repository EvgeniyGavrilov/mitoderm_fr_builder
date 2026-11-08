import { expect, it } from 'vitest';
import { patchedTextColor, textColorChannels, textFields } from './sceneObjectSettings';
import { properties } from '@app/scene-animation/model';
it('round-trips the text color and updates one animated color channel independently', () => {
  expect(patchedTextColor('#d4af37', textColorChannels('#d4af37'))).toBe('#d4af37');
  expect(patchedTextColor('#d4af37', { colorRed: 0 })).toBe('#00af37');
  expect(patchedTextColor('#d4af37', { color: '#123456' })).toBe('#123456');
  for (const field of textFields) if (field.channel) expect(properties[field.channel]).toBeDefined();
});
