import type { Localized } from '../i18n';
import { requestReview, ReviewRequestError } from './client';
import { parseDocument, setDocument } from './store';

const TOKEN_KEY = 'mitoderm-review-token';
let verifiedToken: string | null = null;
let config: Promise<string> | undefined;

function token() {
  const params = new URLSearchParams(location.hash.slice(1));
  const incoming = params.get('review');
  if (incoming) {
    sessionStorage.setItem(TOKEN_KEY, incoming);
    params.delete('review');
    history.replaceState(null, '', location.pathname + location.search + (params.size ? '#' + params : ''));
  }
  return sessionStorage.getItem(TOKEN_KEY) ?? '';
}
export const hasReviewToken = () => Boolean(token());
export const isReviewAuthenticated = () => verifiedToken !== null && verifiedToken === token();
export function clearReviewSession() { verifiedToken = null; config = undefined; sessionStorage.removeItem(TOKEN_KEY); }

async function api() {
  if (!config) config = fetch('/review-config.json', { cache: 'no-store', signal: AbortSignal.timeout(10000) })
    .then(async response => {
      if (!response.ok) throw new Error('Не удалось загрузить настройки AWS');
      const result = await response.json();
      if (typeof result.api !== 'string' || !result.api.startsWith('https://')) throw new Error('Неверный адрес AWS');
      return result.api as string;
    }).catch(error => { config = undefined; throw error; });
  return config;
}
async function read(signal?: AbortSignal) {
  const access = token();
  if (!access) throw new ReviewRequestError(401, 'Откройте полную ссылку редактора');
  const base = await api();
  const result = await requestReview(base, access, 'GET', undefined, signal);
  if (token() !== access) throw new ReviewRequestError(401, 'Сессия изменилась');
  if (result.revision !== null && typeof result.revision !== 'string') throw new Error('Неверная версия файла AWS');
  return { document: parseDocument(result.document), revision: result.revision, base, access };
}
export async function loadReviewTranslations() {
  if (!hasReviewToken()) return;
  setDocument((await read()).document);
}
export async function checkReviewPermission() {
  try {
    const result = await read();
    verifiedToken = result.access;
    setDocument(result.document);
    return true;
  } catch (error) {
    verifiedToken = null;
    if (error instanceof ReviewRequestError && [401, 403].includes(error.status)) return false;
    throw error;
  }
}

/** Adapt the existing editor's one-entry save contract to the versioned S3 file. */
export async function saveReviewTranslation(id: string, expected: Partial<Localized> | null, translation: Localized, signal?: AbortSignal) {
  const latest = await read(signal);
  const current = latest.document.entries[id] ?? null;
  if ((current === null) !== (expected === null) || (['en', 'ru', 'he'] as const).some(lang => current?.[lang] !== expected?.[lang])) {
    throw new ReviewRequestError(409, 'Перевод изменён в другом редакторе');
  }
  const document = parseDocument({ format: 1, entries: { ...latest.document.entries, [id]: translation } });
  await requestReview(latest.base, latest.access, 'PUT', { document, revision: latest.revision }, signal);
  return document;
}
