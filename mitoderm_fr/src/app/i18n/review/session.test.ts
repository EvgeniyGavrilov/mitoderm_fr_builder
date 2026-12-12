import { afterEach, expect, it, vi } from 'vitest';
import { checkReviewPermission, loadReviewTranslations, saveReviewTranslation, clearReviewSession, isReviewAuthenticated } from './session';
import { getDocument, translationId } from './store';

const original = { en: 'Title', ru: 'Название', he: 'כותרת' };
const id = translationId('title', original);
afterEach(() => { clearReviewSession(); sessionStorage.clear(); });

function remote(entries = {}) {
  sessionStorage.setItem('mitoderm-review-token', 'test-token');
  const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
    if (url === '/review-config.json') return Response.json({ api: 'https://review.example/' });
    return Response.json(options?.method === 'PUT' ? { revision: '"new"' } : { document: { format: 1, entries }, revision: '"old"' });
  });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

it('loads saved content without unlocking the editor until Ctrl+E checks access', async () => {
  remote({ [id]: { en: 'Saved' } });
  await loadReviewTranslations();
  expect(getDocument().entries[id].en).toBe('Saved');
  expect(isReviewAuthenticated()).toBe(false);
  expect(await checkReviewPermission()).toBe(true);
  expect(isReviewAuthenticated()).toBe(true);
});

it('saves only the selected text and retains changes to other entries', async () => {
  const other = translationId('other', original);
  const fetcher = remote({ [other]: { ru: 'Другое' } });
  const saved = await saveReviewTranslation(id, null, original);
  expect(saved.entries).toEqual({ [other]: { ru: 'Другое' }, [id]: original });
  const put = fetcher.mock.calls.find(([, options]) => options?.method === 'PUT');
  expect(JSON.parse(String(put?.[1]?.body))).toEqual({ document: saved, revision: '"old"' });
});

it('rejects a stale text without overwriting the server', async () => {
  const fetcher = remote({ [id]: { en: 'Edited elsewhere' } });
  await expect(saveReviewTranslation(id, null, original)).rejects.toMatchObject({ status: 409 });
  expect(fetcher.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(false);
});

it('does not grant access without a valid token', async () => {
  remote();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => url === '/review-config.json'
    ? Response.json({ api: 'https://review.example/' }) : new Response('{}', { status: 401 })));
  expect(await checkReviewPermission()).toBe(false);
  expect(isReviewAuthenticated()).toBe(false);
});
