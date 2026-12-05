import { expect, it, vi } from 'vitest';
import { editorFetch } from '@app/auth/api';
import { saveLayer } from './api';
import { emptyLayer, isLayer, validHref } from './document';
vi.mock('@app/auth/api', () => ({ editorFetch: vi.fn() }));
it('saves the imported JSON snapshot without a preliminary GET', async () => {
  const response = { componentId: 'Example', version: 'v2', revision: 'a'.repeat(64), exists: true, document: emptyLayer() };
  vi.mocked(editorFetch).mockResolvedValue(Response.json(response));
  await saveLayer('Example', 'v2', emptyLayer(), { ...emptyLayer(), enabled: true }, new AbortController().signal);
  expect(editorFetch).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(vi.mocked(editorFetch).mock.calls[0][1]?.body))).toEqual({ componentId: 'Example', version: 'v2', expected: emptyLayer(), document: { schemaVersion: 1, enabled: true, areas: [] } });
});
it.each([409, 422, 401])('distinguishes HTTP %s including middleware plain text', async status => {
  vi.mocked(editorFetch).mockResolvedValue(new Response(status === 401 ? 'Unauthorized' : JSON.stringify({ error: { code: status === 409 ? 'revision_conflict' : 'invalid_document' } }), { status }));
  await expect(saveLayer('Example', 'v1', emptyLayer(), emptyLayer(), new AbortController().signal)).rejects.toMatchObject({ status });
});
it('rejects a response belonging to another version and rejects images in the layer', async () => {
  vi.mocked(editorFetch).mockResolvedValue(Response.json({ componentId: 'Example', version: 'v2', revision: 'a'.repeat(64), exists: true, document: emptyLayer() }));
  await expect(saveLayer('Example', 'v1', emptyLayer(), emptyLayer(), new AbortController().signal)).rejects.toMatchObject({ code: 'invalid_response' });
  expect(isLayer({ ...emptyLayer(), images: {} })).toBe(false);
  expect(isLayer(emptyLayer())).toBe(true);
});
it.each(['javascript:alert(1)', '//evil.test', '/%2fevil.test', '/path%0a', 'data:text/html,x', 'https://user:pass@test.com'])('rejects unsafe links: %s', href => expect(validHref(href)).toBe(false));
