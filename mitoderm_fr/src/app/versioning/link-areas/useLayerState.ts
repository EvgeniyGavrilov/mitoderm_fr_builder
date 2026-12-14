import { useCallback, useEffect, useRef, useState } from 'react';
import { AUTH_LOST_EVENT } from '@app/auth/api';
import { bundledLayer } from './catalog';
import { LayerError, saveLayer } from './api';
import { emptyLayer, isLayer, isPointList, isPolygon, type AreaGeometry, type LayerResponse, type LinkArea, type LinkAreasDocument } from './document';
import type { Viewport } from './LinkAreas';
export const LAYER_SAVED_EVENT = 'mitoderm-link-layer-saved';
type Drawing = { id: string; viewport: Viewport; original: AreaGeometry | null };
type Model = { owner: string; source: string; document: LinkAreasDocument; saved: LinkAreasDocument; saving: boolean; editing: boolean; error: string | null; notice: boolean; viewport: Viewport | null; drawing: Drawing | null };
const dirty = (model: Model) => JSON.stringify(model.document) !== JSON.stringify(model.saved);
const restoreDrawing = (model: Model): Model => {
  const drawing = model.drawing;
  if (!drawing) return model;
  return { ...model, drawing: null, document: { ...model.document, areas: drawing.original === null
    ? model.document.areas.filter(area => area.id !== drawing.id)
    : model.document.areas.map(area => area.id === drawing.id ? { ...area, [drawing.viewport]: drawing.original } : area) } };
};

/** Both viewing and editing start from the version JSON. Only saving calls Go. */
export function useLayerState(componentId: string, version: string) {
  const owner = `${componentId}/${version}`;
  let imported: LinkAreasDocument, sourceError = false;
  try { imported = bundledLayer(componentId, version); } catch { imported = emptyLayer(); sourceError = true; }
  const source = sourceError ? 'invalid' : JSON.stringify(imported);
  const initial = (): Model => ({ owner, source, document: imported, saved: imported, saving: false, editing: false, error: sourceError ? 'source' : null, notice: false, viewport: null, drawing: null });
  const [state, setState] = useState(initial);
  let current = state;
  if (state.owner !== owner) { current = initial(); setState(current); }
  else if (state.source !== source) {
    // HMR refreshes JSON. Preserve a dirty draft and require an explicit local reset.
    const conflict = dirty(state) && JSON.stringify(state.document) !== source;
    current = sourceError ? { ...state, source, error: 'source' } : { ...state, source, saved: imported,
      document: conflict ? state.document : imported, error: conflict ? 'conflict' : null };
    setState(current);
  }
  const latest = useRef(current); latest.current = current;
  const request = useRef<AbortController | null>(null), sequence = useRef(0);
  const cancel = useCallback(() => { request.current?.abort(); request.current = null; sequence.current++; }, []);
  useEffect(() => cancel, [cancel, owner]);
  const open = useCallback(() => {
    setState(old => old.owner === owner ? { ...old, editing: true } : old);
    return () => {
      if (latest.current.owner !== owner) return;
      cancel(); setState(old => ({ ...restoreDrawing(old), editing: false, viewport: null, saving: false }));
    };
  }, [owner, cancel]);
  const change = (document: LinkAreasDocument) => {
    if (current.saving || current.error === 'source') return;
    setState(old => ({ ...old, document, notice: false, drawing: old.drawing && document.areas.some(area => area.id === old.drawing?.id) ? old.drawing : null }));
  };
  const reset = () => {
    if (current.saving || current.error === 'source') return;
    setState(old => ({ ...old, document: old.saved, drawing: null, error: null, notice: false }));
  };
  const startPolygon = (viewport: Viewport) => {
    if (current.saving || current.error === 'source' || current.drawing || current.document.areas.length >= 200) return;
    let index = 1;
    while (current.document.areas.some(area => area.id === `area-${index}`)) index++;
    const id = `area-${index}`;
    const area: LinkArea = { id, name: '', href: '', label: { en: '', ru: '', he: '' }, desktop: [], mobile: [] };
    setState(old => ({ ...old, document: { ...old.document, enabled: true, areas: [...old.document.areas, area] }, drawing: { id, viewport, original: null }, notice: false }));
  };
  const editPolygon = (id: string, viewport: Viewport) => {
    const area = current.document.areas.find(area => area.id === id);
    if (current.saving || current.error === 'source' || current.drawing || !area || !isPointList(area[viewport])) return;
    setState(old => ({ ...old, drawing: { id, viewport, original: area[viewport] } }));
  };
  const finishPolygon = () => {
    const drawing = current.drawing;
    const area = drawing && current.document.areas.find(area => area.id === drawing.id);
    if (!drawing || !area || !isPolygon(area[drawing.viewport])) return;
    const other = drawing.viewport === 'desktop' ? 'mobile' : 'desktop';
    const points = area[drawing.viewport];
    setState(old => ({ ...old, drawing: null, document: { ...old.document, areas: old.document.areas.map(item => item.id === drawing.id
      ? { ...item, [other]: isPolygon(item[other]) ? item[other] : points.map(point => [...point]) } : item) } }));
  };
  const cancelPolygon = () => setState(old => restoreDrawing(old));
  const undoPolygonPoint = () => {
    const drawing = current.drawing;
    const area = drawing && current.document.areas.find(area => area.id === drawing.id);
    if (!drawing || !area || !isPointList(area[drawing.viewport])) return;
    const points = area[drawing.viewport].slice(0, -1);
    setState(old => ({ ...old, document: { ...old.document, areas: old.document.areas.map(item => item.id === drawing.id ? { ...item, [drawing.viewport]: points } : item) } }));
  };
  const save = async () => {
    const draft = latest.current;
    if (request.current || draft.drawing || !dirty(draft) || !isLayer(draft.document) || draft.error === 'conflict' || draft.error === 'source') return;
    const controller = new AbortController(), id = ++sequence.current; request.current = controller;
    setState(old => ({ ...old, saving: true, error: null, notice: false }));
    try {
      const response = await saveLayer(componentId, version, draft.saved, draft.document, controller.signal);
      if (sequence.current !== id || latest.current.owner !== owner) return;
      setState(old => ({ ...old, document: response.document, saved: response.document, saving: false, notice: true }));
      window.dispatchEvent(new CustomEvent(LAYER_SAVED_EVENT, { detail: response }));
    } catch (error) {
      if (sequence.current !== id || latest.current.owner !== owner || controller.signal.aborted) return;
      const code = error instanceof LayerError && error.status === 409 ? 'conflict' : 'save';
      setState(old => ({ ...old, saving: false, error: code }));
    } finally { if (sequence.current === id) request.current = null; }
  };
  useEffect(() => {
    const saved = (event: Event) => {
      const response = (event as CustomEvent<LayerResponse>).detail;
      if (response.componentId !== componentId || response.version !== version || !isLayer(response.document)) return;
      setState(old => old.saving ? old : dirty(old)
        ? { ...old, saved: response.document, error: 'conflict' }
        : { ...old, saved: response.document, document: response.document });
    };
    const lost = () => { cancel(); setState(old => ({ ...old, document: old.saved, drawing: null, editing: false, saving: false, error: null })); };
    window.addEventListener(LAYER_SAVED_EVENT, saved); window.addEventListener(AUTH_LOST_EVENT, lost);
    return () => { window.removeEventListener(LAYER_SAVED_EVENT, saved); window.removeEventListener(AUTH_LOST_EVENT, lost); };
  }, [componentId, version, cancel]);
  return { ...current, componentId, version, dirty: dirty(current), open, change, reset, save, startPolygon, editPolygon, finishPolygon, cancelPolygon, undoPolygonPoint, setViewport: (viewport: Viewport) => setState(old => old.drawing ? old : { ...old, viewport }) };
}
export type LayerController = ReturnType<typeof useLayerState>;
