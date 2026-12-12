import { useSyncExternalStore } from 'react';
import type { Lang, Localized } from '../i18n';

export type ReviewDocument = { format: 1; entries: Record<string, Partial<Localized>> };
export const reviewMode = import.meta.env.MODE === 'review';
export const translationId = (key: string, original: Localized) => JSON.stringify([key, original.en, original.ru, original.he]);
export function parseDocument(input: unknown): ReviewDocument {
  const value = input as ReviewDocument;
  if (!value || value.format !== 1 || !value.entries || typeof value.entries !== 'object' || Array.isArray(value.entries)) throw new Error('Неверный формат переводов');
  if (Object.keys(value.entries).length > 20000) throw new Error('Слишком много переводов');
  for (const [id, patch] of Object.entries(value.entries)) {
    const parts = JSON.parse(id);
    if (!Array.isArray(parts) || parts.length !== 4 || parts.some(x => typeof x !== 'string')) throw new Error('Неверный ключ перевода');
    if (!patch || typeof patch !== 'object' || Array.isArray(patch) || !Object.keys(patch).length) throw new Error('Неверный перевод');
    for (const [lang, text] of Object.entries(patch)) {
      if (!['en', 'ru', 'he'].includes(lang) || typeof text !== 'string' || !text.trim() || text.length > 50000) throw new Error('Перевод должен содержать текст');
    }
  }
  return { format: 1, entries: value.entries };
}
let document: ReviewDocument = { format: 1, entries: {} };
const listeners = new Set<() => void>();
export const getDocument = () => document;
export function setDocument(next: ReviewDocument) {
  document = parseDocument(next);
  listeners.forEach(listener => listener());
}
export function useReviewDocument() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, getDocument, getDocument);
}
export function translated(key: string, original: Localized | undefined, lang: Lang, entries: ReviewDocument['entries']) {
  if (!original) return key;
  return entries[translationId(key, original)]?.[lang] ?? original[lang] ?? original.en ?? key;
}
export async function loadLocalTranslations() {
  if (reviewMode) {
    const { loadReviewTranslations } = await import('./session');
    await loadReviewTranslations();
    return;
  }
  const response = await fetch('/translation-overrides.json', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (response.status === 404) return;
  if (!response.ok) throw new Error('Не удалось загрузить переводы');
  // Vite/SPA hosts may serve index.html for an absent optional file.
  if (!response.headers.get('content-type')?.includes('application/json')) return;
  setDocument(parseDocument(await response.json()));
}
