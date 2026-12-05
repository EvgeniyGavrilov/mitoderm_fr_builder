import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { L, useOptionalLang } from '@i18n/i18n';
import { validHref, type Bounds, type LinkArea, type LinkAreasDocument } from './document';
export type { Bounds, LinkArea, LinkAreasDocument } from './document';
export type Viewport = 'desktop' | 'mobile';
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Coordinates are percentages of the component's content box. */
export function adjustBounds([x, y, w, h]: Bounds, dx: number, dy: number, resize: boolean): Bounds {
  if (!resize) return [clamp(x + dx, w / 2, 100 - w / 2), clamp(y + dy, h / 2, 100 - h / 2), w, h];
  const width = clamp(w + dx, 1, 100 - x + w / 2), height = clamp(h + dy, 1, 100 - y + h / 2);
  return [x + (width - w) / 2, y + (height - h) / 2, width, height];
}

type Props = { value: LinkAreasDocument; onChange: (value: LinkAreasDocument) => void; viewport: Viewport; editing: boolean; controls?: boolean; interactive?: boolean; renderLinks?: boolean };
/** Controlled rendering and pointer/keyboard tools; media belongs entirely to the component. */
export function LinkAreas({ value, onChange, viewport, editing, controls = true, interactive = !editing, renderLinks = true }: Props) {
  const language = useOptionalLang(), tr = language?.tr ?? (value => value.ru), lang = language?.lang ?? 'ru';
  const layer = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; pointer: number; x: number; y: number; width: number; height: number; bounds: Bounds; resize: boolean } | null>(null);
  const bounds = (id: string, next: Bounds) => onChange({ ...value, areas: value.areas.map(area => area.id === id ? { ...area, [viewport]: next } : area) });
  const start = (event: PointerEvent<HTMLButtonElement>, area: LinkArea, resize: boolean) => {
    const rect = layer.current?.getBoundingClientRect();
    if (event.button !== 0 || !rect?.width || !rect.height) return;
    event.preventDefault(); event.stopPropagation();
    drag.current = { id: area.id, pointer: event.pointerId, x: event.clientX, y: event.clientY, width: rect.width, height: rect.height, bounds: area[viewport], resize };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (d && d.pointer === event.pointerId) bounds(d.id, adjustBounds(d.bounds, (event.clientX - d.x) * 100 / d.width, (event.clientY - d.y) * 100 / d.height, d.resize));
  };
  const end = (event: PointerEvent<HTMLButtonElement>) => { if (drag.current?.pointer === event.pointerId) drag.current = null; };
  const key = (event: KeyboardEvent<HTMLButtonElement>, area: LinkArea, resize: boolean) => {
    const step = event.shiftKey ? 1 : .1;
    const dx = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
    const dy = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
    if (dx || dy) { event.preventDefault(); bounds(area.id, adjustBounds(area[viewport], dx, dy, resize)); }
  };
  return <>
    {value.enabled && <div ref={layer} data-link-areas-layer style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {value.areas.map(area => {
        const [x, y, width, height] = area[viewport], name = area.name || area.id;
        const caption = area.label[lang];
        return <div key={area.id} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%`, transform: 'translate(-50%, -50%)', outline: editing ? '2px solid var(--mito-gold, #a8874c)' : undefined, background: editing ? 'rgb(168 135 76 / 12%)' : undefined }}>
          {renderLinks && validHref(area.href) && <a href={area.href} aria-label={caption || name} tabIndex={!interactive ? -1 : undefined} style={{ position: 'absolute', inset: 0, pointerEvents: interactive ? 'auto' : 'none' }}>{caption && <span className="link-area-caption">{caption}</span>}</a>}
          {editing && <>
            <button type="button" data-editor-tools aria-label={`${tr(L('Move', 'Переместить', 'הזזה'))} ${name}`} className="link-area-handle link-area-move" title={name} onPointerDown={e => start(e, area, false)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={e => key(e, area, false)}>✥</button>
            <button type="button" data-editor-tools aria-label={`${tr(L('Resize', 'Изменить размер', 'שינוי גודל'))} ${name}`} className="link-area-handle link-area-resize" onPointerDown={e => start(e, area, true)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={e => key(e, area, true)}>↘</button>
          </>}
        </div>;
      })}
    </div>}
    {editing && controls && <div data-editor-tools>
      <label><input type="checkbox" checked={value.enabled} onChange={event => onChange({ ...value, enabled: event.target.checked })} />{tr(L('Link areas', 'Области ссылок', 'אזורי קישור'))}</label>
      {value.enabled && <LinkAreaFields value={value} onChange={onChange} viewport={viewport} />}
    </div>}
  </>;
}

export function LinkAreaFields({ value, onChange, viewport }: Omit<Props, 'editing'>) {
  const language = useOptionalLang(), tr = language?.tr ?? (value => value.ru);
  const change = (id: string, patch: Partial<LinkArea>) => onChange({ ...value, areas: value.areas.map(area => area.id === id ? { ...area, ...patch } : area) });
  const add = () => {
    let index = 1;
    while (value.areas.some(area => area.id === `area-${index}`)) index++;
    onChange({ ...value, areas: [...value.areas, { id: `area-${index}`, name: '', href: '', label: { en: '', ru: '', he: '' }, desktop: [50, 50, 20, 20], mobile: [50, 50, 30, 20] }] });
  };
  return <>
    <button type="button" onClick={add} disabled={value.areas.length >= 200}>{tr(L('Add area', 'Добавить область', 'הוספת אזור'))}</button>
    {value.areas.map(area => <fieldset className="link-area-fields" key={area.id}>
      <legend>{area.name || area.id}</legend>
      <label>{tr(L('Area name', 'Название области', 'שם האזור'))}<input value={area.name} onChange={event => change(area.id, { name: event.target.value })} /></label>
      <label>{tr(L('Area link', 'Ссылка области', 'קישור האזור'))}<input dir="ltr" placeholder="/catalog" value={area.href} aria-invalid={!validHref(area.href)} onChange={event => change(area.id, { href: event.target.value })} /></label>
      {(['en', 'ru', 'he'] as const).map(lang => <label key={lang}>{tr(L('Caption', 'Подпись', 'כיתוב'))} {lang.toUpperCase()}<input dir={lang === 'he' ? 'rtl' : 'ltr'} value={area.label[lang]} onChange={event => change(area.id, { label: { ...area.label, [lang]: event.target.value } })} /></label>)}
      <div className="link-area-coordinates" dir="ltr">{['X %', 'Y %', tr(L('Width %', 'Ширина %', 'רוחב %')), tr(L('Height %', 'Высота %', 'גובה %'))].map((label, index) => <label key={index}>{label}<input type="number" min={index < 2 ? 0 : .1} max={100} step={.1} value={Number(area[viewport][index].toFixed(3))} onChange={event => {
        const next = [...area[viewport]] as Bounds; next[index] = Number(event.target.value); change(area.id, { [viewport]: next });
      }} /></label>)}</div>
      <button type="button" aria-label={`${tr(L('Delete area', 'Удалить область', 'מחיקת אזור'))}: ${area.name || area.id}`} onClick={() => onChange({ ...value, areas: value.areas.filter(item => item.id !== area.id) })}>{tr(L('Delete area', 'Удалить область', 'מחיקת אזור'))}</button>
    </fieldset>)}
  </>;
}
