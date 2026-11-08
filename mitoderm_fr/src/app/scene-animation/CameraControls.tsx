import { useSceneFile } from './SceneFileContext';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { SceneEditorAPI } from './sceneBridge';
import { cameraFaces, moveCameraPoint, projectCameraPoint, validateCameraView, type CameraFace, type CameraView } from './cameraView';

export function useCameraViews(api: SceneEditorAPI | undefined, storageKey: string, active = true) {
  const file = useSceneFile();
  const key = `${storageKey}:camera-views`;
  const touched = useRef(new Set<string>());
  const [views, setViews] = useState<Record<string, CameraView>>({});
  useEffect(() => {
    const loaded: Record<string, CameraView> = {};
    try {
      const saved = file ? file.current().cameraViews ?? {} : JSON.parse(localStorage.getItem(key) ?? '{}');
      for (const [id, value] of Object.entries(saved)) {
        if (!api?.readCamera?.(id)) continue;
        const view = validateCameraView(value as CameraView); loaded[id] = view; touched.current.add(id); if (active) api.setCameraView?.(id, view);
      }
    } catch { /* Invalid saved views never replace procedural framing. */ }
    setViews(loaded);
    return () => { if (api?.editSession) return; touched.current.forEach(id => { if (api?.readCamera?.(id)) api.setCameraView?.(id, file?.initial.cameraViews?.[id] ?? null); }); touched.current.clear(); };
  }, [api, key, active, file?.initial]);
  return { views, setView(id: string, view: CameraView | null) {
    const next = { ...views }; if (view) next[id] = validateCameraView(view); else delete next[id];
    touched.current.add(id); api?.setCameraView?.(id, view); setViews(next);
    if (file) file.setCamera(id, view); else localStorage.setItem(key, JSON.stringify(next));
  } };
}
function CameraNumber({ label, value, onChange }: { label: string; value: number; onChange(value: number): void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(Number(value.toFixed(3)))), [value]);
  function save() { const n = Number(draft); if (draft.trim() && Number.isFinite(n)) onChange(n); else setDraft(String(value)); }
  return <label>{label}<input type="number" aria-label={label} step="0.1" value={draft} onChange={e => setDraft(e.target.value)} onBlur={save} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} /></label>;
}
export function CameraControls({ api, id, manual, onChange }: { api: SceneEditorAPI; id: string; manual?: CameraView; onChange(view: CameraView | null): void }) {
  const file = useSceneFile();
  const [face, setFace] = useState<CameraFace>('top'), [radius, setRadius] = useState(15), [error, setError] = useState('');
  const [, refresh] = useState(0), svg = useRef<SVGSVGElement>(null), dragging = useRef<'position' | 'target' | null>(null);
  const view = manual ?? api.readCamera?.(id);
  useEffect(() => {
    const current = api.readCamera?.(id);
    if (current) setRadius(Math.max(5, ...current.position.map(Math.abs), ...current.target.map(Math.abs)) * 1.3);
  }, [api, id]);
  if (!view) return null;
  const camera = projectCameraPoint(view.position, face, radius), target = projectCameraPoint(view.target, face, radius);
  function change(next: CameraView | null) { try { onChange(next); setError(''); refresh(n => n + 1); } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); } }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (!dragging.current || !view) return;
    const bounds = event.currentTarget.getBoundingClientRect(); if (!bounds.width || !bounds.height) return;
    const x = Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100)), y = Math.max(0, Math.min(100, (event.clientY - bounds.top) / bounds.height * 100));
    change({ ...view, [dragging.current]: moveCameraPoint(view[dragging.current], face, radius, x, y) });
  }
  return <section className="scene-camera" aria-label="Камера и направление взгляда">
    <strong>Камера · {manual ? 'ручной режим' : 'автоматический режим сцены'}</strong>
    <p>Точка — камера, конец стрелки — цель взгляда. Перетаскивайте их на схеме. Выбор грани меняет только проекцию схемы.</p>
    <div className="scene-camera__faces">{Object.entries(cameraFaces).map(([key, value]) => <button type="button" key={key} aria-pressed={face === key} onClick={() => setFace(key as CameraFace)}>{value.label}</button>)}</div>
    <svg ref={svg} viewBox="0 0 100 100" className="scene-camera__map" aria-label={`Схема камеры: ${cameraFaces[face].label}`} onPointerMove={move} onPointerUp={e => { dragging.current = null; if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); }} onPointerCancel={() => { dragging.current = null; }} onLostPointerCapture={() => { dragging.current = null; }}>
      <path d="M0 50H100M50 0V100" stroke="#42645c" strokeWidth=".4" />
      <text x="96" y="47" textAnchor="end">{cameraFaces[face].signs[0] > 0 ? '+' : '−'}{'XYZ'[cameraFaces[face].axes[0]]}</text>
      <text x="53" y="7">{cameraFaces[face].signs[1] > 0 ? '+' : '−'}{'XYZ'[cameraFaces[face].axes[1]]}</text>
      <text x="52" y="56">0</text>
      <line x1={camera[0]} y1={camera[1]} x2={target[0]} y2={target[1]} stroke="#72ead0" strokeWidth="1" />
      <path d="M-4 -2.5L0 0L-4 2.5" transform={`translate(${target[0]} ${target[1]}) rotate(${Math.atan2(target[1] - camera[1], target[0] - camera[0]) * 180 / Math.PI})`} fill="none" stroke="#72ead0" strokeWidth="1" />
      {(['position', 'target'] as const).map((key, index) => { const point = index ? target : camera; return <circle key={key} cx={point[0]} cy={point[1]} r="3" fill={index ? '#e7b86c' : '#72ead0'} role="button" aria-label={index ? 'Перетащить цель камеры' : 'Перетащить положение камеры'} onPointerDown={e => { e.preventDefault(); dragging.current = key; svg.current?.setPointerCapture?.(e.pointerId); }}><title>{index ? 'Цель взгляда' : 'Положение камеры'}</title></circle>; })}
    </svg>
    <small>Зелёная точка — камера · золотая — цель. Координаты мировые.</small>
    <CameraNumber label="Масштаб схемы ±" value={radius} onChange={n => setRadius(Math.min(10000, Math.max(.1, n)))} />
    {(['position', 'target'] as const).map(key => <div className="scene-camera__coordinates" key={key}>{view[key].map((value, axis) => <CameraNumber key={axis} label={`${key === 'position' ? 'Камера' : 'Цель'} ${'XYZ'[axis]}`} value={value} onChange={n => { const point = [...view[key]]; point[axis] = n; change({ ...view, [key]: point }); }} />)}</div>)}
    <CameraNumber label="Угол обзора, °" value={view.fov} onChange={fov => change({ ...view, fov })} />
    <CameraNumber label="Ближняя граница" value={view.near} onChange={near => change({ ...view, near })} />
    <CameraNumber label="Дальняя граница" value={view.far} onChange={far => change({ ...view, far })} />
    <small>Между ближней и дальней границами камера рисует объекты. В ручном режиме эта поза задаёт исходное положение камеры; назначенная анимация применяется поверх неё. Правка включает ручной режим; {file ? 'Нажмите «Сохранить сцену» для записи в компонент.' : 'Настройки сохраняются в этом браузере.'}</small>
    <button type="button" disabled={!manual} onClick={() => change(null)}>Вернуть автоматическую камеру</button>
    {error && <p role="alert">{error}</p>}
  </section>;
}
