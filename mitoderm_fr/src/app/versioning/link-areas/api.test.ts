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

it('accepts bounded non-degenerate polygons and rejects malformed point lists', () => {
  const polygon = { schemaVersion: 1, enabled: true, areas: [{ id: 'shape', name: 'Фигура', href: '/catalog', label: { en: '', ru: '', he: '' }, desktop: [[10, 10], [70, 10], [70, 40], [40, 80], [10, 40]], mobile: [50, 50, 20, 20] }] };
  expect(isLayer(polygon)).toBe(true);
  const withDesktop = (desktop: unknown) => ({ ...polygon, areas: [{ ...polygon.areas[0], desktop }] });
  expect(isLayer(withDesktop([[0, 0], [10, 0]]))).toBe(false);
  expect(isLayer(withDesktop([[0, 0], [10, 0], [20, 0]]))).toBe(false);
  expect(isLayer(withDesktop([[0, 0], [101, 0], [20, 20]]))).toBe(false);
  expect(isLayer(withDesktop(Array.from({ length: 101 }, (_, index) => [index % 100, Math.floor(index / 100)])))).toBe(false);
});
