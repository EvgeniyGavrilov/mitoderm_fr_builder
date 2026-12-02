import { expect, it, vi } from 'vitest';
import { editorFetch } from '@app/auth/api';
import { readLayer, saveLayer } from './api';
import { emptyLayer, isLayer, validHref } from './document';
vi.mock('@app/auth/api', () => ({ editorFetch: vi.fn() }));
it('loads the current owner revision and sends only the image-free API contract', async () => {
  const response = { componentId: 'Example', version: 'v2', revision: 'a'.repeat(64), exists: false, document: emptyLayer() };
  vi.mocked(editorFetch).mockImplementation(async () => Response.json(response));
  const signal = new AbortController().signal;
  const current = await readLayer('Example', 'v2', signal);
  await saveLayer('Example', 'v2', current.revision, { ...current.document, enabled: true }, signal);
  expect(editorFetch).toHaveBeenNthCalledWith(1, '/ui-builder/components/link-areas?componentId=Example&version=v2', { signal });
  const payload = JSON.parse(String(vi.mocked(editorFetch).mock.calls[1][1]?.body));
  expect(payload).toEqual({ componentId: 'Example', version: 'v2', expectedRevision: response.revision, document: { schemaVersion: 1, enabled: true, areas: [] } });
});
it.each([409, 422, 401])('distinguishes HTTP %s including middleware plain text', async status => {
  vi.mocked(editorFetch).mockResolvedValue(new Response(status === 401 ? 'Unauthorized' : JSON.stringify({ error: { code: status === 409 ? 'revision_conflict' : 'invalid_document' } }), { status }));
  await expect(readLayer('Example', 'v1', new AbortController().signal)).rejects.toMatchObject({ status });
});
it('rejects a response belonging to another version and rejects images in the layer', async () => {
  vi.mocked(editorFetch).mockResolvedValue(Response.json({ componentId: 'Example', version: 'v2', revision: 'a'.repeat(64), exists: true, document: emptyLayer() }));
  await expect(readLayer('Example', 'v1', new AbortController().signal)).rejects.toMatchObject({ code: 'invalid_response' });
  expect(isLayer({ ...emptyLayer(), images: {} })).toBe(false);
  expect(isLayer(emptyLayer())).toBe(true);
});
it.each(['javascript:alert(1)', '//evil.test', '/%2fevil.test', '/path%0a', 'data:text/html,x', 'https://user:pass@test.com'])('rejects unsafe links: %s', href => expect(validHref(href)).toBe(false));
