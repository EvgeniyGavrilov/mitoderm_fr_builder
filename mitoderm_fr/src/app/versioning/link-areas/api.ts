import { editorFetch } from '@app/auth/api';
import { isLayer, type LayerResponse, type LinkAreasDocument } from './document';
const endpoint = '/ui-builder/components/link-areas';
export class LayerError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}
async function responseDocument(response: Response, componentId: string, version: string): Promise<LayerResponse> {
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new LayerError(response.status, result?.error?.code ?? 'request_failed');
  if (result?.componentId !== componentId || result?.version !== version || !/^[a-f0-9]{64}$/.test(result.revision) || typeof result.exists !== 'boolean' || !isLayer(result.document)) throw new LayerError(500, 'invalid_response');
  return result;
}
export async function readLayer(componentId: string, version: string, signal: AbortSignal) {
  return responseDocument(await editorFetch(`${endpoint}?${new URLSearchParams({ componentId, version })}`, { signal }), componentId, version);
}
export async function saveLayer(componentId: string, version: string, expectedRevision: string, document: LinkAreasDocument, signal: AbortSignal) {
  return responseDocument(await editorFetch(endpoint, { method: 'PATCH', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ componentId, version, expectedRevision, document }) }), componentId, version);
}
