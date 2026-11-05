import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { NumberField } from './NumberField';
import { clamp, type AnimationClip } from './model';
import { defaultOrbit, defaultBezier, samplePath, splitBezier, type BezierNode, type BezierPath, type BezierTiming, type Vec3 } from './motion';

const planes = { xy: [0, 1], xz: [0, 2], yz: [1, 2] } as const;
function VectorFields({ name, value, onChange, limit = 100 }: { name: string; value: Vec3; onChange(value: Vec3): void; limit?: number }) {
  return <fieldset className="scene-editor__vector"><legend>{name}</legend>{value.map((v, index) => <NumberField key={index} label={`${name} ${'XYZ'[index]}`} value={v} min={-limit} max={limit} step={.05} onChange={next => onChange(value.map((old, i) => i === index ? next : old) as Vec3)} />)}</fieldset>;
}
function svgPoint(event: ReactPointerEvent<SVGSVGElement>): [number, number] | null {
  const bounds = event.currentTarget.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;
  const [, , width, height] = (event.currentTarget.getAttribute('viewBox') ?? '0 0 300 240').split(/\s+/).map(Number);
  return [(event.clientX - bounds.left) / bounds.width * width, (event.clientY - bounds.top) / bounds.height * height];
}
const timingPresets: [string, BezierTiming][] = [
  ['Равномерно', [0, 0, 1, 1]], ['Ease', [.25, .1, .25, 1]], ['Разгон', [.42, 0, 1, 1]],
  ['Торможение', [0, 0, .58, 1]], ['Разгон / торможение', [.42, 0, .58, 1]], ['С перелётом', [.34, 1.56, .64, 1]],
];
function TimingEditor({ value, onChange }: { value: BezierTiming; onChange(value: BezierTiming): void }) {
  const [drag, setDrag] = useState<0 | 2 | null>(null);
  const [x1, y1, x2, y2] = value;
  const point = (x: number, y: number) => `${40 + x * 220},${200 - y * 80}`;
  const move = (index: 0 | 2, x: number, y: number) => {
    const next = [...value] as BezierTiming; next[index] = clamp(x); next[index + 1] = clamp(y, -1, 2); onChange(next);
  };
  return <div>
    <div className="scene-editor__toolbar">{timingPresets.map(([name, curve]) => <button type="button" key={name} onClick={() => onChange([...curve])}>{name}</button>)}</div>
    <svg className="scene-editor__curve" viewBox="0 0 300 300" preserveAspectRatio="none" role="group" aria-label="Кривая скорости Безье" onPointerMove={event => { if (drag === null) return; const p = svgPoint(event); if (p) move(drag, (p[0] - 40) / 220, (200 - p[1]) / 80); }} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
      <path className="scene-editor__grid" d="M40 120H260V200H40Z M40 200L260 120" />
      <path className="scene-editor__handle" d={`M${point(0, 0)}L${point(x1, y1)} M${point(1, 1)}L${point(x2, y2)}`} />
      <path className="scene-editor__curve-line" d={`M${point(0, 0)}C${point(x1, y1)} ${point(x2, y2)} ${point(1, 1)}`} />
      {([0, 2] as const).map(index => <circle key={index} cx={40 + value[index] * 220} cy={200 - value[index + 1] * 80} r={7} tabIndex={0} role="button" aria-label={`Ручка скорости ${index / 2 + 1}`} onPointerDown={event => { event.preventDefault(); event.currentTarget.ownerSVGElement?.setPointerCapture?.(event.pointerId); setDrag(index); }} onKeyDown={event => {
        const offsets: Record<string, [number, number]> = { ArrowLeft: [-.01, 0], ArrowRight: [.01, 0], ArrowUp: [0, .01], ArrowDown: [0, -.01] };
        const offset = offsets[event.key]; if (offset) { event.preventDefault(); move(index, value[index] + offset[0], value[index + 1] + offset[1]); }
      }} />)}
      <text x="40" y="222">0%</text><text x="238" y="222">100%</text><text x="60" y="270">X — время · Y — прогресс движения</text>
    </svg>
    <div className="scene-editor__row">{value.map((v, index) => <NumberField key={index} label={['Безье X1', 'Безье Y1', 'Безье X2', 'Безье Y2'][index]} value={v} min={index % 2 ? -1 : 0} max={index % 2 ? 2 : 1} step={.01} onChange={next => onChange(value.map((old, i) => index === i ? next : old) as BezierTiming)} />)}</div>
    <code>cubic-bezier({value.map(v => Number(v.toFixed(3))).join(', ')})</code>
    <p className="scene-editor__muted">Перетаскивайте ручки или используйте стрелки. Y за пределами 0–1 даёт перелёт. Кривая управляет скоростью, а не формой пути.</p>
  </div>;
}

type Bounds = { left: number; bottom: number; size: number };
function BezierEditor({ path, onChange, lockOrigin = false }: { path: BezierPath; onChange(path: BezierPath): void; lockOrigin?: boolean }) {
  const [projection, setProjection] = useState<keyof typeof planes>('xy');
  const [selected, setSelected] = useState(0);
  const [linked, setLinked] = useState(false);
  const [drag, setDrag] = useState<{ index: number; part: keyof BezierNode; bounds: Bounds } | null>(null);
  const index = Math.min(selected, path.nodes.length - 1), node = path.nodes[index];
  const [u, v] = planes[projection];
  const controls = path.nodes.flatMap(n => [n.point, n.point.map((x, i) => x + n.in[i]), n.point.map((x, i) => x + n.out[i])]);
  const left = Math.min(...controls.map(p => p[u])), right = Math.max(...controls.map(p => p[u]));
  const bottom = Math.min(...controls.map(p => p[v])), top = Math.max(...controls.map(p => p[v]));
  const size = Math.max(1, right - left, top - bottom) * 1.3;
  const bounds = drag?.bounds ?? { left: (left + right - size) / 2, bottom: (bottom + top - size) / 2, size };
  const point = (p: number[]) => [(p[u] - bounds.left) / bounds.size * 300, 240 - (p[v] - bounds.bottom) / bounds.size * 240];
  const samples = Array.from({ length: 201 }, (_, i) => point(samplePath(path, i / 200)));
  function edit(i: number, part: keyof BezierNode, value: Vec3) {
    if (lockOrigin && i === 0 && part === 'point') return;
    const nodes = path.nodes.map(n => ({ ...n })); nodes[i] = { ...nodes[i], [part]: value };
    if (linked && part !== 'point') {
      const mirrored = value.map((v, axis) => clamp(v, -(100 - Math.abs(nodes[i].point[axis])), 100 - Math.abs(nodes[i].point[axis]))) as Vec3;
      nodes[i][part] = mirrored;
      nodes[i][part === 'in' ? 'out' : 'in'] = mirrored.map(v => -v) as Vec3;
    }
    for (const handle of ['in', 'out'] as const) nodes[i][handle] = nodes[i][handle].map((v, axis) => clamp(v + nodes[i].point[axis], -100, 100) - nodes[i].point[axis]) as Vec3;
    onChange({ ...path, nodes });
  }
  return <>
    <label>Проекция для редактирования<select aria-label="Проекция траектории" value={projection} onChange={event => { setProjection(event.target.value as keyof typeof planes); setDrag(null); }}>{Object.keys(planes).map(p => <option key={p} value={p}>{p.toUpperCase()}</option>)}</select></label>
    <svg className="scene-editor__path" viewBox="0 0 300 240" preserveAspectRatio="none" role="group" aria-label={`Траектория Безье ${projection.toUpperCase()}`} onPointerMove={event => {
      if (!drag) return; const p = svgPoint(event); if (!p) return;
      const value = [...path.nodes[drag.index][drag.part]] as Vec3;
      const origin = path.nodes[drag.index].point;
      value[u] = clamp(bounds.left + p[0] / 300 * bounds.size - (drag.part === 'point' ? 0 : origin[u]), drag.part === 'point' ? -100 : -200, drag.part === 'point' ? 100 : 200);
      value[v] = clamp(bounds.bottom + (1 - p[1] / 240) * bounds.size - (drag.part === 'point' ? 0 : origin[v]), drag.part === 'point' ? -100 : -200, drag.part === 'point' ? 100 : 200);
      edit(drag.index, drag.part, value);
    }} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
      <path className="scene-editor__grid" d="M0 120H300 M150 0V240" />
      <polyline className="scene-editor__curve-line" points={samples.map(p => p.join(',')).join(' ')} />
      {path.nodes.map((n, i) => (['point', ...(index === i ? ['in', 'out'] : [])] as (keyof BezierNode)[]).map(part => {
        const position = part === 'point' ? n.point : n.point.map((x, axis) => x + n[part][axis]);
        const [cx, cy] = point(position), [ax, ay] = point(n.point);
        return <g key={`${i}-${part}`}>{part !== 'point' && <line className="scene-editor__handle" x1={ax} y1={ay} x2={cx} y2={cy} />}<circle cx={cx} cy={cy} r={part === 'point' ? 6 : 4} className={index === i ? 'is-selected' : ''} tabIndex={0} role="button" aria-label={`${part === 'point' ? 'Точка' : part === 'in' ? 'Входная ручка' : 'Выходная ручка'} ${i + 1}`} onPointerDown={event => { event.preventDefault(); event.currentTarget.ownerSVGElement?.setPointerCapture?.(event.pointerId); setSelected(i); if (!(lockOrigin && i === 0 && part === 'point')) setDrag({ index: i, part, bounds }); }} onFocus={() => setSelected(i)} onKeyDown={event => {
          const axis = event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? u : v;
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
          event.preventDefault(); const value = [...n[part]] as Vec3;
          value[axis] = clamp(value[axis] + (event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -.1 : .1), part === 'point' ? -100 : -200, part === 'point' ? 100 : 200); edit(i, part, value);
        }} /></g>;
      }))}
    </svg>
    <p className="scene-editor__muted">Точки и ручки можно перетаскивать. Стрелки сдвигают выбранную точку на 0,1. Третья координата меняется в полях ниже или в другой проекции.</p>
    <label>Точка<select aria-label="Точка пути" value={index} onChange={event => setSelected(Number(event.target.value))}>{path.nodes.map((_, i) => <option value={i} key={i}>Точка {i + 1}</option>)}</select></label>
    <fieldset disabled={lockOrigin && index === 0} className="scene-editor__locked-fields"><VectorFields name="Координата" value={node.point} onChange={value => edit(index, 'point', value)} /></fieldset>
    <label><input type="checkbox" checked={linked} onChange={event => setLinked(event.target.checked)} /> Зеркальные ручки при редактировании</label>
    <VectorFields name="Входная ручка" limit={200} value={node.in} onChange={value => edit(index, 'in', value)} />
    <VectorFields name="Выходная ручка" limit={200} value={node.out} onChange={value => edit(index, 'out', value)} />
    <div className="scene-editor__toolbar"><button type="button" disabled={path.nodes.length >= 64} onClick={() => { const segment = Math.min(index, path.closed ? path.nodes.length - 1 : path.nodes.length - 2); onChange(splitBezier(path, segment)); setSelected(segment + 1); }}>＋ Разделить сегмент</button><button type="button" disabled={path.nodes.length <= 2 || (lockOrigin && index === 0)} onClick={() => { onChange({ ...path, nodes: path.nodes.filter((_, i) => i !== index) }); setSelected(Math.max(0, index - 1)); }}>Удалить точку</button></div>
    <label><input type="checkbox" checked={path.closed} onChange={event => onChange({ ...path, closed: event.target.checked })} /> Замкнуть траекторию</label>
  </>;
}

export function MotionControls({ clip, onChange, lockOrigin = false }: { clip: AnimationClip; onChange(patch: Partial<AnimationClip>): void; lockOrigin?: boolean }) {
  const path = clip.path;
  return <div className="scene-editor__motion">
    <h3>Движение в пространстве</h3>
    <label>Тип траектории<select aria-label="Тип траектории" value={path?.type ?? 'keyframes'} onChange={event => onChange({ path: event.target.value === 'orbit' ? defaultOrbit() : event.target.value === 'bezier' ? defaultBezier() : undefined })}><option value="keyframes">XYZ из ключевых кадров</option><option value="orbit">Окружность / эллипс / спираль</option><option value="bezier">Произвольная Безье 3D</option></select></label>
    {path?.type === 'orbit' && <>
      <label>Плоскость<select value={path.plane} onChange={event => onChange({ path: { ...path, plane: event.target.value as typeof path.plane } })}><option value="xy">XY · вокруг Z</option><option value="xz">XZ · вокруг Y</option><option value="yz">YZ · вокруг X</option></select></label>
      <fieldset disabled={lockOrigin} className="scene-editor__locked-fields"><VectorFields name="Центр орбиты" value={path.center} onChange={center => onChange({ path: { ...path, center } })} /></fieldset>{lockOrigin && <p>Центр вычисляется из закреплённого старта, радиусов и начального угла орбиты.</p>}
      <div className="scene-editor__row">{path.radii.map((radius, i) => <NumberField key={i} label={`Радиус ${i + 1}`} value={radius} min={.001} max={100} step={.1} onChange={value => onChange({ path: { ...path, radii: path.radii.map((r, index) => index === i ? value : r) as [number, number] } })} />)}</div>
      <VectorFields name="Наклон плоскости, °" value={path.rotation} limit={36000} onChange={rotation => onChange({ path: { ...path, rotation } })} />
      <NumberField label="Начало орбиты, °" value={path.startAngle} min={-36000} max={36000} step={1} onChange={startAngle => onChange({ path: { ...path, startAngle } })} />
      <NumberField label="Обороты по орбите" value={path.turns} min={-100} max={100} step={.25} onChange={turns => onChange({ path: { ...path, turns } })} />
      <NumberField label="Подъём вдоль нормали" value={path.rise} min={-100} max={100} step={.1} onChange={rise => onChange({ path: { ...path, rise } })} />
      <p className="scene-editor__muted">Равные радиусы дают круг. Отрицательные обороты меняют направление, дробные — дугу. Подъём превращает орбиту в спираль.</p>
    </>}
    {path?.type === 'bezier' && <BezierEditor path={path} onChange={path => onChange({ path })} lockOrigin={lockOrigin} />}
    {path && <><label><input type="checkbox" checked={path.constantSpeed} onChange={event => onChange({ path: { ...path, constantSpeed: event.target.checked } })} /> Равномерно по длине пути</label><p className="scene-editor__muted">Траектория задаёт XYZ вместо ключевых кадров. Путь показан в сцене при предпросмотре. Равномерность по длине применяется до кривой скорости.</p></>}
    <h3>Вращение вокруг своей оси</h3>
    <label><input type="checkbox" checked={Boolean(clip.spin)} onChange={event => onChange({ spin: event.target.checked ? { axis: 'y', turns: 10, startAngle: 0 } : undefined })} /> Отдельное вращение</label>
    {clip.spin && <>
      <label>Ось вращения<select value={clip.spin.axis} onChange={event => onChange({ spin: { ...clip.spin!, axis: event.target.value as 'x' | 'y' | 'z' } })}>{['x', 'y', 'z'].map(axis => <option key={axis} value={axis}>{axis.toUpperCase()}</option>)}</select></label>
      <NumberField label="Обороты вокруг своей оси" value={clip.spin.turns} min={-100} max={100} step={.25} onChange={turns => onChange({ spin: { ...clip.spin!, turns } })} />
      <fieldset disabled={lockOrigin} className="scene-editor__locked-fields"><NumberField label="Начальный угол вращения, °" value={clip.spin.startAngle} min={-36000} max={36000} step={1} onChange={startAngle => onChange({ spin: { ...clip.spin!, startAngle } })} /></fieldset>
      <p className="scene-editor__muted">{clip.spin.turns} оборотов = {clip.spin.turns * 360}°. Вращение задаёт угол выбранной оси вместо ключевых кадров. Остальные оси доступны в кадрах.</p>
    </>}
    <h3>Скорость / easing</h3>
    <label>Режим скорости<select aria-label="Режим скорости" value={clip.timing ? 'bezier' : clip.easing} onChange={event => onChange(event.target.value === 'bezier' ? { timing: [.42, 0, .58, 1] } : { timing: undefined, easing: event.target.value as AnimationClip['easing'] })}><option value="linear">Линейно</option><option value="smooth">Плавно</option><option value="curve">Прежняя кривая XYZ через кадры</option><option value="bezier">Cubic-bezier</option></select></label>
    {clip.timing && <TimingEditor value={clip.timing} onChange={timing => onChange({ timing })} />}
  </div>;
}
