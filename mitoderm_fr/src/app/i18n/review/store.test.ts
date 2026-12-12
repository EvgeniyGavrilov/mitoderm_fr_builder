import { expect, it } from 'vitest';
import { parseDocument, translationId, translated, setDocument, getDocument } from './store';

const original = { en: 'Title', ru: 'Название', he: 'כותרת' };
it('keeps versions with the same key separate and preserves untouched languages', () => {
  const id = translationId('title', original);
  const entries = { [id]: { ru: 'Новое название' } };
  expect(translated('title', original, 'ru', entries)).toBe('Новое название');
  expect(translated('title', original, 'en', entries)).toBe('Title');
  expect(translated('title', { ...original, en: 'Other version' }, 'ru', entries)).toBe('Название');
});
it('validates downloaded data and round trips Unicode, newlines and markup as plain text', () => {
  const document = { format: 1, entries: { [translationId('title', original)]: { he: '<b>שלום</b>\nחדש' } } };
  expect(parseDocument(JSON.parse(JSON.stringify(document)))).toEqual(document);
  for (const invalid of [null, {}, { ...document, format: 2 }, { format: 1, entries: { bad: { en: 'text' } } },
    { format: 1, entries: { [translationId('title', original)]: { en: '' } } },
    { format: 1, entries: { [translationId('title', original)]: { fr: 'text' } } }]) {
    expect(() => parseDocument(invalid)).toThrow();
  }
});
it('replaces the snapshot only with valid documents', () => {
  setDocument({ format: 1, entries: {} });
  const before = getDocument();
  expect(() => setDocument({ format: 1, entries: { invalid: {} } } as never)).toThrow();
  expect(getDocument()).toBe(before);
});
