import { useCallback, useEffect, useRef, useState } from 'react';
import { AUTH_LOST_EVENT } from '@app/auth/api';
import { bundledLayer } from './catalog';
import { LayerError, readLayer, saveLayer } from './api';
import { isLayer, type LayerResponse, type LinkAreasDocument } from './document';
import type { Viewport } from './LinkAreas';
export const LAYER_SAVED_EVENT = 'mitoderm-link-layer-saved';
type Model = { owner: string; document: LinkAreasDocument; saved: LinkAreasDocument; revision: string | null; loading: boolean; saving: boolean; editing: boolean; error: string | null; notice: boolean; viewport: Viewport | null };
const dirty = (model: Model) => JSON.stringify(model.document) !== JSON.stringify(model.saved);

/** A local draft per displayed owner. No optimistic revision updates and no automatic conflict retry. */
export function useLayerState(componentId: string, version: string) {
  const owner = `${componentId}/${version}`;
  const initial = (): Model => { const document = bundledLayer(componentId, version); return { owner, document, saved: document, revision: null, loading: false, saving: false, editing: false, error: null, notice: false, viewport: null }; };
  const [state, setState] = useState(initial);
  const current = state.owner === owner ? state : initial();
  if (state.owner !== owner) setState(current);
  const latest = useRef(current); latest.current = current;
  const request = useRef<AbortController | null>(null), sequence = useRef(0);
  const cancel = useCallback(() => { request.current?.abort(); request.current = null; sequence.current++; }, []);
  useEffect(() => cancel, [cancel]);
  const start = useCallback(() => { cancel(); const controller = new AbortController(); const id = ++sequence.current; request.current = controller; return { controller, id }; }, [cancel]);
  const load = useCallback(async () => {
    const { controller, id } = start();
    setState(old => old.owner === owner ? { ...old, loading: true, error: null, notice: false } : old);
    try {
      const response = await readLayer(componentId, version, controller.signal);
      if (sequence.current !== id || latest.current.owner !== owner) return;
      setState(old => ({ ...old, document: response.document, saved: response.document, revision: response.revision, loading: false, saving: false }));
    } catch (error) {
      const code = error instanceof LayerError && error.status === 404 && error.code === 'request_failed' ? 'route' : 'load';
      if (sequence.current === id && latest.current.owner === owner && !controller.signal.aborted) setState(old => ({ ...old, loading: false, error: code }));
    } finally { if (sequence.current === id) request.current = null; }
  }, [componentId, version, owner, start]);
  const open = useCallback(() => {
    setState(old => old.owner === owner ? { ...old, editing: true } : old);
    if (!latest.current.revision) void load();
    return () => {
      if (latest.current.owner !== owner) return;
      const pending = request.current !== null;
      cancel();
      setState(old => ({ ...old, editing: false, viewport: null, loading: false, saving: false, ...(pending ? { revision: null } : {}) }));
    };
  }, [owner, load, cancel]);
  const change = (document: LinkAreasDocument) => {
    if (!current.revision || current.loading || current.saving) return;
    setState(old => ({ ...old, document, notice: false }));
  };
  const save = async () => {
    const draft = latest.current;
    if (request.current || !draft.revision || !dirty(draft) || !isLayer(draft.document) || draft.error === 'conflict') return;
    const { controller, id } = start();
    setState(old => ({ ...old, saving: true, error: null, notice: false }));
    try {
      const response = await saveLayer(componentId, version, draft.revision, draft.document, controller.signal);
      if (sequence.current !== id || latest.current.owner !== owner) return;
      setState(old => ({ ...old, document: response.document, saved: response.document, revision: response.revision, saving: false, notice: true }));
      window.dispatchEvent(new CustomEvent(LAYER_SAVED_EVENT, { detail: response }));
    } catch (error) {
      if (sequence.current !== id || latest.current.owner !== owner || controller.signal.aborted) return;
      const code = error instanceof LayerError && error.status === 409 ? 'conflict' : error instanceof LayerError && error.status === 422 ? 'invalid' : 'save';
      setState(old => ({ ...old, saving: false, error: code }));
    } finally { if (sequence.current === id) request.current = null; }
  };
  useEffect(() => {
    const saved = (event: Event) => {
      const response = (event as CustomEvent<LayerResponse>).detail;
      if (response.componentId !== componentId || response.version !== version || !isLayer(response.document)) return;
      setState(old => dirty(old) || old.loading || old.saving ? old : { ...old, saved: response.document, document: response.document, revision: response.revision });
    };
    const lost = () => { cancel(); setState(old => ({ ...old, document: old.saved, editing: false, revision: null, saving: false, loading: false, error: 'load' })); };
    window.addEventListener(LAYER_SAVED_EVENT, saved); window.addEventListener(AUTH_LOST_EVENT, lost);
    return () => { window.removeEventListener(LAYER_SAVED_EVENT, saved); window.removeEventListener(AUTH_LOST_EVENT, lost); };
  }, [componentId, version, cancel]);
  return { ...current, componentId, version, dirty: dirty(current), open, change, load, save, setViewport: (viewport: Viewport) => setState(old => ({ ...old, viewport })) };
}
export type LayerController = ReturnType<typeof useLayerState>;
