import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { L, useOptionalLang } from '@i18n/i18n';
import { isBounds, isPointList, isPolygon, MAX_POLYGON_POINTS, validHref, type AreaGeometry, type Bounds, type LinkArea, type LinkAreasDocument, type Point, type Polygon } from './document';
export type { AreaGeometry, Bounds, LinkArea, LinkAreasDocument, Point, Polygon } from './document';
export type Viewport = 'desktop' | 'mobile';
export type PolygonDrawing = { id: string; viewport: Viewport } | null;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const rounded = (n: number) => Number(n.toFixed(3));

/** Coordinates are percentages of the component's content box. */
export function adjustBounds([x, y, w, h]: Bounds, dx: number, dy: number, resize: boolean): Bounds {
  if (!resize) return [clamp(x + dx, w / 2, 100 - w / 2), clamp(y + dy, h / 2, 100 - h / 2), w, h];
  const width = clamp(w + dx, 1, 100 - x + w / 2), height = clamp(h + dy, 1, 100 - y + h / 2);
  return [x + (width - w) / 2, y + (height - h) / 2, width, height];
}

export function polygonBounds(points: Polygon): Bounds {
  if (!points.length) return [50, 50, 1, 1];
  const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  return [(left + right) / 2, (top + bottom) / 2, Math.max(right - left, .001), Math.max(bottom - top, .001)];
}

export function adjustPolygon(points: Polygon, dx: number, dy: number, resize: boolean): Polygon {
  if (!isPolygon(points)) return points;
  const bounds = polygonBounds(points), [x, y, width, height] = bounds;
  if (resize) {
    const [nextX, nextY, nextWidth, nextHeight] = adjustBounds(bounds, dx, dy, true);
    return points.map(([px, py]) => [rounded(clamp(nextX + (px - x) * nextWidth / width, 0, 100)), rounded(clamp(nextY + (py - y) * nextHeight / height, 0, 100))]);
  }
  const left = x - width / 2, right = x + width / 2, top = y - height / 2, bottom = y + height / 2;
  const moveX = clamp(dx, -left, 100 - right), moveY = clamp(dy, -top, 100 - bottom);
  return points.map(([px, py]) => [rounded(px + moveX), rounded(py + moveY)]);
}

type DrawingProps = {
  drawing?: PolygonDrawing;
  onStartPolygon?: (viewport: Viewport) => void;
  onEditPolygon?: (id: string, viewport: Viewport) => void;
  onFinishDrawing?: () => void;
  onCancelDrawing?: () => void;
  onUndoDrawing?: () => void;
};
type Props = { value: LinkAreasDocument; onChange: (value: LinkAreasDocument) => void; viewport: Viewport; editing: boolean; controls?: boolean; interactive?: boolean; renderLinks?: boolean } & DrawingProps;
type Drag = { pointer: number; x: number; y: number; width: number; height: number; id: string } & (
  { kind: 'bounds'; bounds: Bounds; resize: boolean } |
  { kind: 'polygon'; points: Polygon; resize: boolean } |
  { kind: 'vertex'; points: Polygon; index: number }
);

/** Controlled rendering and pointer/keyboard tools; media belongs entirely to the component. */
export function LinkAreas({ value, onChange, viewport, editing, controls = true, interactive = !editing, renderLinks = true, drawing, onStartPolygon, onEditPolygon, onFinishDrawing, onCancelDrawing, onUndoDrawing }: Props) {
  const language = useOptionalLang(), tr = language?.tr ?? (value => value.ru), lang = language?.lang ?? 'ru';
  const layer = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const activeDrawing = drawing?.viewport === viewport ? drawing : null;
  const setGeometry = (id: string, next: AreaGeometry) => onChange({ ...value, areas: value.areas.map(area => area.id === id ? { ...area, [viewport]: next } : area) });
  const measurement = (event: PointerEvent<HTMLButtonElement>) => {
    const rect = layer.current?.getBoundingClientRect();
    if (event.button !== 0 || !rect?.width || !rect.height) return null;
    event.preventDefault(); event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    return { pointer: event.pointerId, x: event.clientX, y: event.clientY, width: rect.width, height: rect.height };
  };
  const start = (event: PointerEvent<HTMLButtonElement>, area: LinkArea, resize: boolean) => {
    const geometry = area[viewport], base = measurement(event);
    if (!base) return;
    if (isBounds(geometry)) drag.current = { ...base, id: area.id, kind: 'bounds', bounds: geometry, resize };
    else if (isPolygon(geometry)) drag.current = { ...base, id: area.id, kind: 'polygon', points: geometry, resize };
  };
  const startVertex = (event: PointerEvent<HTMLButtonElement>, area: LinkArea, index: number) => {
    const points = area[viewport], base = measurement(event);
    if (base && isPointList(points)) drag.current = { ...base, id: area.id, kind: 'vertex', points, index };
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId) return;
    const dx = (event.clientX - d.x) * 100 / d.width, dy = (event.clientY - d.y) * 100 / d.height;
    if (d.kind === 'bounds') setGeometry(d.id, adjustBounds(d.bounds, dx, dy, d.resize));
    else if (d.kind === 'polygon') setGeometry(d.id, adjustPolygon(d.points, dx, dy, d.resize));
    else {
      const [x, y] = d.points[d.index];
      const next = d.points.map((point, index) => index === d.index ? [rounded(clamp(x + dx, 0, 100)), rounded(clamp(y + dy, 0, 100))] as Point : point);
      setGeometry(d.id, next);
    }
  };
  const end = (event: PointerEvent<HTMLButtonElement>) => { if (drag.current?.pointer === event.pointerId) drag.current = null; };
  const arrows = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 1 : .1;
    const dx = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
    const dy = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
    if (dx || dy) event.preventDefault();
    return { dx, dy };
  };
  const key = (event: KeyboardEvent<HTMLButtonElement>, area: LinkArea, resize: boolean) => {
    const { dx, dy } = arrows(event);
    if (!dx && !dy) return;
    const geometry = area[viewport];
    setGeometry(area.id, isBounds(geometry) ? adjustBounds(geometry, dx, dy, resize) : adjustPolygon(geometry, dx, dy, resize));
  };
  const vertexKey = (event: KeyboardEvent<HTMLButtonElement>, area: LinkArea, index: number) => {
    const points = area[viewport];
    if (!isPointList(points)) return;
    if ((event.key === 'Backspace' || event.key === 'Delete') && points.length > 3) {
      event.preventDefault(); setGeometry(area.id, points.filter((_, pointIndex) => pointIndex !== index)); return;
    }
    const { dx, dy } = arrows(event);
    if (!dx && !dy) return;
    const [x, y] = points[index];
    setGeometry(area.id, points.map((point, pointIndex) => pointIndex === index ? [clamp(x + dx, 0, 100), clamp(y + dy, 0, 100)] as Point : point));
  };
  const draw = (event: PointerEvent<HTMLDivElement>) => {
    const area = activeDrawing && value.areas.find(area => area.id === activeDrawing.id);
    const rect = layer.current?.getBoundingClientRect();
    if (!activeDrawing || !area || event.button !== 0 || !rect?.width || !rect.height) return;
    const points = area[viewport];
    if (!isPointList(points)) return;
    event.preventDefault(); event.stopPropagation(); event.currentTarget.focus({ preventScroll: true });
    const point: Point = [rounded(clamp((event.clientX - rect.left) * 100 / rect.width, 0, 100)), rounded(clamp((event.clientY - rect.top) * 100 / rect.height, 0, 100))];
    if (points.length >= 3) {
      const first = points[0];
      if (Math.hypot(event.clientX - rect.left - first[0] * rect.width / 100, event.clientY - rect.top - first[1] * rect.height / 100) <= 12) { onFinishDrawing?.(); return; }
    }
    if (points.length < MAX_POLYGON_POINTS) setGeometry(area.id, [...points, point]);
  };
  const drawingKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!activeDrawing) return;
    if (event.key === 'Escape') onCancelDrawing?.();
    else if (event.key === 'Enter') {
      const area = value.areas.find(area => area.id === activeDrawing.id);
      if (area && isPolygon(area[viewport])) onFinishDrawing?.(); else return;
    } else if (event.key === 'Backspace') onUndoDrawing?.();
    else return;
    event.preventDefault(); event.stopPropagation();
  };
  const drawingProps = { drawing, onStartPolygon, onEditPolygon, onFinishDrawing, onCancelDrawing, onUndoDrawing };
  return <>
    {value.enabled && <div ref={layer} data-link-areas-layer data-drawing={activeDrawing?.id} tabIndex={activeDrawing ? 0 : undefined}
      aria-label={activeDrawing ? tr(L('Draw polygon: click to add points', 'Рисование многоугольника: нажимайте для добавления точек', 'ציור מצולע: לחצו כדי להוסיף נקודות')) : undefined}
      style={{ position: 'absolute', inset: 0, pointerEvents: activeDrawing ? 'auto' : 'none', cursor: activeDrawing ? 'crosshair' : undefined, touchAction: activeDrawing ? 'none' : undefined }}
      onPointerDown={activeDrawing ? draw : undefined} onKeyDown={activeDrawing ? drawingKey : undefined}>
      {value.areas.map(area => {
        const geometry = area[viewport], name = area.name || area.id, caption = area.label[lang];
        if (isPointList(geometry)) {
          const points = geometry, valid = isPolygon(points), [x, y, width, height] = polygonBounds(points);
          const serialized = points.map(point => point.join(',')).join(' ');
          const drawingThis = activeDrawing?.id === area.id;
          return <div key={area.id} data-link-area-polygon={area.id} style={{ position: 'absolute', inset: 0 }}>
            {editing && <svg className="link-area-polygon" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {points.length >= 3 ? <polygon points={serialized} /> : <polyline points={serialized} />}
              {points.map(([px, py], index) => <circle key={index} cx={px} cy={py} r={drawingThis && index === 0 && points.length >= 3 ? 1.2 : .65} />)}
            </svg>}
            {renderLinks && valid && validHref(area.href) && <><a href={area.href} aria-label={caption || name} tabIndex={!interactive ? -1 : undefined}
              className="link-area-polygon-link" style={{ position: 'absolute', inset: 0, pointerEvents: interactive ? 'auto' : 'none', clipPath: `polygon(${points.map(([px, py]) => `${px}% ${py}%`).join(', ')})` }}>
              {caption && <span className="link-area-caption link-area-caption--polygon" style={{ left: `${x}%`, top: `${y}%` }}>{caption}</span>}
            </a><span aria-hidden="true" data-link-area-tooltip={name} style={{ position: 'absolute', left: `${x}%`, top: `${y - height / 2}%`, pointerEvents: 'none' }} /></>}
            {editing && !activeDrawing && <>
              {valid && <button type="button" data-editor-tools aria-label={`${tr(L('Move', 'Переместить', 'הזזה'))} ${name}`} className="link-area-handle link-area-move" title={name}
                style={{ left: `${x}%`, top: `${y - height / 2}%`, transform: 'translate(-50%, -50%)' }} onPointerDown={event => start(event, area, false)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={event => key(event, area, false)}>✥</button>}
              {valid && <button type="button" data-editor-tools aria-label={`${tr(L('Resize', 'Изменить размер', 'שינוי גודל'))} ${name}`} className="link-area-handle link-area-resize"
                style={{ left: `${x + width / 2}%`, top: `${y + height / 2}%`, right: 'auto', bottom: 'auto', transform: 'translate(-50%, -50%)' }} onPointerDown={event => start(event, area, true)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={event => key(event, area, true)}>↘</button>}
              {points.map(([px, py], index) => <button type="button" data-editor-tools key={index} aria-label={`${tr(L('Point', 'Точка', 'נקודה'))} ${index + 1}: ${name}`} className="link-area-handle link-area-vertex"
                style={{ left: `${px}%`, top: `${py}%` }} onPointerDown={event => startVertex(event, area, index)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={event => vertexKey(event, area, index)}>{index + 1}</button>)}
            </>}
          </div>;
        }
        const [x, y, width, height] = geometry;
        return <div key={area.id} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%`, transform: 'translate(-50%, -50%)', outline: editing ? '2px solid var(--mito-gold, #a8874c)' : undefined, background: editing ? 'rgb(168 135 76 / 12%)' : undefined }}>
          {renderLinks && validHref(area.href) && <a href={area.href} aria-label={caption || name} tabIndex={!interactive ? -1 : undefined} style={{ position: 'absolute', inset: 0, pointerEvents: interactive ? 'auto' : 'none' }}>{caption && <span className="link-area-caption">{caption}</span>}</a>}
          {editing && !activeDrawing && <>
            <button type="button" data-editor-tools aria-label={`${tr(L('Move', 'Переместить', 'הזזה'))} ${name}`} className="link-area-handle link-area-move" title={name} onPointerDown={event => start(event, area, false)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={event => key(event, area, false)}>✥</button>
            <button type="button" data-editor-tools aria-label={`${tr(L('Resize', 'Изменить размер', 'שינוי גודל'))} ${name}`} className="link-area-handle link-area-resize" onPointerDown={event => start(event, area, true)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={event => key(event, area, true)}>↘</button>
          </>}
        </div>;
      })}
    </div>}
    {editing && controls && <div data-editor-tools>
      <label><input type="checkbox" checked={value.enabled} onChange={event => onChange({ ...value, enabled: event.target.checked })} />{tr(L('Link areas', 'Области ссылок', 'אזורי קישור'))}</label>
      {value.enabled && <LinkAreaFields value={value} onChange={onChange} viewport={viewport} {...drawingProps} />}
    </div>}
  </>;
}

export function LinkAreaFields({ value, onChange, viewport, drawing, onStartPolygon, onEditPolygon, onFinishDrawing, onCancelDrawing, onUndoDrawing }: Pick<Props, 'value' | 'onChange' | 'viewport'> & DrawingProps) {
  const language = useOptionalLang(), tr = language?.tr ?? (value => value.ru);
  const change = (id: string, patch: Partial<LinkArea>) => onChange({ ...value, areas: value.areas.map(area => area.id === id ? { ...area, ...patch } : area) });
  const add = () => {
    let index = 1;
    while (value.areas.some(area => area.id === `area-${index}`)) index++;
    onChange({ ...value, areas: [...value.areas, { id: `area-${index}`, name: '', href: '', label: { en: '', ru: '', he: '' }, desktop: [50, 50, 20, 20], mobile: [50, 50, 30, 20] }] });
  };
  return <>
    <button type="button" onClick={add} disabled={Boolean(drawing) || value.areas.length >= 200}>{tr(L('Add area', 'Добавить область', 'הוספת אזור'))}</button>
    {onStartPolygon && <button type="button" onClick={() => onStartPolygon(viewport)} disabled={Boolean(drawing) || value.areas.length >= 200}>{tr(L('Add polygon', 'Добавить многоугольник', 'הוספת מצולע'))}</button>}
    {value.areas.map(area => {
      const geometry = area[viewport], points = isPointList(geometry) ? geometry : null, name = area.name || area.id;
      const active = drawing?.id === area.id && drawing.viewport === viewport;
      return <fieldset className="link-area-fields" key={area.id} data-drawing={active || undefined}>
        <legend>{name}</legend>
        <label>{tr(L('Area name', 'Название области', 'שם האזור'))}<input value={area.name} onChange={event => change(area.id, { name: event.target.value })} /></label>
        <label>{tr(L('Area link', 'Ссылка области', 'קישור האזור'))}<input dir="ltr" placeholder="/catalog" value={area.href} aria-invalid={!validHref(area.href)} onChange={event => change(area.id, { href: event.target.value })} /></label>
        {(['en', 'ru', 'he'] as const).map(lang => <label key={lang}>{tr(L('Caption', 'Подпись', 'כיתוב'))} {lang.toUpperCase()}<input dir={lang === 'he' ? 'rtl' : 'ltr'} value={area.label[lang]} onChange={event => change(area.id, { label: { ...area.label, [lang]: event.target.value } })} /></label>)}
        {isBounds(geometry) && <div className="link-area-coordinates" dir="ltr">{['X %', 'Y %', tr(L('Width %', 'Ширина %', 'רוחב %')), tr(L('Height %', 'Высота %', 'גובה %'))].map((label, index) => <label key={index}>{label}<input type="number" min={index < 2 ? 0 : .1} max={100} step={.1} value={Number(geometry[index].toFixed(3))} onChange={event => {
          const next = [...geometry] as Bounds; next[index] = Number(event.target.value); change(area.id, { [viewport]: next });
        }} /></label>)}</div>}
        {points && <>
          <p>{tr(L('Polygon points', 'Точки многоугольника', 'נקודות המצולע'))}: {points.length} / {MAX_POLYGON_POINTS}</p>
          {active && <div className="link-area-drawing-controls" role="group" aria-label={tr(L('Polygon drawing', 'Рисование многоугольника', 'ציור מצולע'))}>
            <p>{tr(L('Click on the component to add points. Click the first point or press Enter to finish; Backspace undoes the last point; Esc cancels.', 'Нажимайте на компонент, чтобы добавить точки. Нажмите на первую точку или Enter для завершения; Backspace удаляет последнюю точку; Esc отменяет.', 'לחצו על הרכיב כדי להוסיף נקודות. לחצו על הנקודה הראשונה או Enter לסיום; Backspace מוחק את הנקודה האחרונה; Escape מבטל.'))}</p>
            <button type="button" disabled={!isPolygon(points)} onClick={onFinishDrawing}>{tr(L('Finish polygon', 'Завершить фигуру', 'סיום המצולע'))}</button>
            <button type="button" disabled={!points.length} onClick={onUndoDrawing}>{tr(L('Undo last point', 'Отменить последнюю точку', 'ביטול הנקודה האחרונה'))}</button>
            <button type="button" onClick={onCancelDrawing}>{tr(L('Cancel polygon', 'Отменить фигуру', 'ביטול המצולע'))}</button>
          </div>}
          <div className="link-area-points" dir="ltr">{points.map((point, index) => <div className="link-area-point" key={index}>
            {(['X', 'Y'] as const).map((axis, coordinate) => <label key={axis}>{axis} {index + 1} %<input type="number" min={0} max={100} step={.1} value={Number(point[coordinate].toFixed(3))} onChange={event => {
              const next = points.map(item => [...item] as Point); next[index][coordinate] = Number(event.target.value); change(area.id, { [viewport]: next });
            }} /></label>)}
            <button type="button" disabled={!active && points.length <= 3} aria-label={`${tr(L('Delete point', 'Удалить точку', 'מחיקת נקודה'))} ${index + 1}: ${name}`} onClick={() => {
              const next = points.filter((_, pointIndex) => pointIndex !== index); change(area.id, { [viewport]: next });
            }}>×</button>
          </div>)}</div>
          <button type="button" disabled={points.length >= MAX_POLYGON_POINTS} onClick={() => change(area.id, { [viewport]: [...points, [50, 50]] })}>{tr(L('Add point', 'Добавить точку', 'הוספת נקודה'))}</button>
          {!drawing && onEditPolygon && <button type="button" onClick={() => onEditPolygon(area.id, viewport)}>{tr(L('Edit points on component', 'Изменить точки на компоненте', 'עריכת נקודות על הרכיב'))}</button>}
        </>}
        <button type="button" aria-label={`${tr(L('Delete area', 'Удалить область', 'מחיקת אזור'))}: ${name}`} onClick={() => onChange({ ...value, areas: value.areas.filter(item => item.id !== area.id) })}>{tr(L('Delete area', 'Удалить область', 'מחיקת אזור'))}</button>
      </fieldset>;
    })}
  </>;
}
