import { expect, it, vi } from 'vitest';
import { requestReview } from './client';

it('sends the editor token and revision, and reports concurrent edits without pretending to save', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response('{}', { status: 409 }));
  vi.stubGlobal('fetch', fetcher);
  await expect(requestReview('https://review.example/', 'private', 'PUT', { revision: 'old', document: { format: 1, entries: {} } })).rejects.toThrow('Другой редактор');
  expect(fetcher).toHaveBeenCalledWith('https://review.example/translations', expect.objectContaining({
    method: 'PUT', headers: expect.objectContaining({ 'X-Review-Token': 'private' }),
    body: expect.stringContaining('"revision":"old"'),
  }));
});
it('does not treat an HTTP failure as a successful empty document', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 503 })));
  await expect(requestReview('https://review.example', 'token')).rejects.toThrow('503');
});
