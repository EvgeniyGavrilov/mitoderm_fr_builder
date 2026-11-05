import { useEffect, useMemo, useState } from 'react';
import { properties, sampleClip, clamp, type AnimationClip, type Property, type Values } from '../model';
import { MotionControls } from '../MotionControls';
import { NumberField } from '../NumberField';
import { rebaseClip } from './model';

export function ValuesEditor({ values, channels, onChange }: { values: Values; channels: Property[]; onChange(values: Values): void }) {
  return <div className="scene-editor__values">{channels.map(key => {
    const [label, min, max, step, fallback] = properties[key];
    return <div className="scene-editor__value" key={key}><label><input type="checkbox" aria-label={`Изменять: ${label}`} checked={values[key] !== undefined} onChange={event => { const next = { ...values }; if (event.target.checked) next[key] = fallback; else delete next[key]; onChange(next); }} /></label>
      {values[key] === undefined ? <span>{label} · исходное</span> : <NumberField label={label} value={values[key]!} min={min} max={max} step={step} onChange={value => onChange({ ...values, [key]: value })} />}</div>;
  })}</div>;
}
export function ClipEditor({ initial, channels, lockedStart, previewReset = 0, onSave, onPreview, onStop, onCancel }: {
  initial: AnimationClip; channels: Property[]; lockedStart?: Values;
  previewReset?: number;
  onSave(clip: AnimationClip): void; onPreview(clip: AnimationClip, progress: number): void; onStop(): void; onCancel(): void;
}) {
  const [clip, setClip] = useState(initial), [progress, setProgress] = useState(0), [index, setIndex] = useState(1), [playing, setPlaying] = useState(false), [preview, setPreview] = useState(false);
  const frame = clip.frames[Math.min(index, clip.frames.length - 1)];
  const startSignature = JSON.stringify(lockedStart);
  useEffect(() => { if (lockedStart) setClip(previous => rebaseClip(previous, lockedStart)); }, [startSignature]);
  const motionClip = useMemo(() => lockedStart ? rebaseClip(clip, lockedStart) : clip, [clip, lockedStart]);
  const patch = (next: Partial<AnimationClip>) => { setClip({ ...clip, ...next }); setPlaying(false); };
  useEffect(() => {
    if (preview) onPreview(clip, progress);
  }, [clip, progress, preview]);
  useEffect(() => () => onStop(), []);
  useEffect(() => { setPlaying(false); setPreview(false); }, [previewReset]);
  useEffect(() => {
    if (!playing) return;
    let request = 0;
    const start = performance.now() - progress * clip.duration;
    const tick = (now: number) => { const p = clamp((now - start) / clip.duration); setProgress(p); if (p < 1) request = requestAnimationFrame(tick); else setPlaying(false); };
    request = requestAnimationFrame(tick); return () => cancelAnimationFrame(request);
  }, [playing, clip.duration]);
  return <div className="scene-v2__clip-editor">
    <div className="scene-v2__sticky" aria-label="Время и ключевые кадры">
      <label>Название анимации<input aria-label="Название анимации" value={clip.name} maxLength={120} onChange={event => patch({ name: event.target.value })} /></label>
      <NumberField label="Длительность, мс" value={clip.duration} min={16} max={600000} step={50} onChange={duration => patch({ duration })} />
      <p className="scene-editor__muted">Для скролла скорость задают якоря; длительность используется при воспроизведении и событиях.</p>
      <div className="scene-editor__transport"><button type="button" onClick={() => { if (progress === 1) setProgress(0); setPreview(true); setPlaying(!playing); }}>{playing ? 'Пауза' : 'Проиграть'}</button><button type="button" onClick={() => { setPlaying(false); setPreview(false); onStop(); }}>Завершить просмотр</button><output>{Math.round(progress * 100)}%</output>
        <input aria-label="Прогресс кадра" type="range" min={0} max={1} step={.001} value={progress} onChange={event => { setProgress(Number(event.target.value)); setPlaying(false); setPreview(true); }} /></div>
      <div className="scene-editor__keyframes">{clip.frames.map((f, i) => <button type="button" key={i} aria-pressed={frame === f} onClick={() => { setIndex(i); setProgress(f.at); setPlaying(false); setPreview(true); }}>{Math.round(f.at * 100)}%{i === 0 && lockedStart ? ' 🔒' : ''}</button>)}
        <button type="button" disabled={clip.frames.length >= 100 || clip.frames.some(f => Math.abs(f.at - progress) < .001)} onClick={() => { const frames = [...clip.frames, { at: progress, values: sampleClip(clip, progress) }].sort((a, b) => a.at - b.at); patch({ frames }); setIndex(frames.findIndex(f => f.at === progress)); }}>＋ Кадр здесь</button>
      </div>
      <div className="scene-editor__toolbar"><button type="button" disabled={!clip.name.trim()} onClick={() => onSave(clip)}>{lockedStart ? 'Сохранить и применить шаг' : 'Сохранить пресет'}</button><button type="button" onClick={onCancel}>Отменить редактирование</button></div>
    </div>
    {lockedStart && <p>🔒 Старт наследуется от предыдущего шага. Траектория и пресеты автоматически переносятся в эту точку.</p>}
    <MotionControls clip={motionClip} onChange={patch} lockOrigin={Boolean(lockedStart)} />
    {index === 0 && lockedStart ? <div><strong>Начальное состояние (только чтение)</strong><dl>{Object.entries({ ...frame.values, ...lockedStart }).map(([key, value]) => <div key={key}><dt>{properties[key as Property][0]}</dt><dd>{Number(value!.toFixed(3))}</dd></div>)}</dl></div> : <ValuesEditor values={frame.values} channels={channels.filter(key => !(clip.path && ['x', 'y', 'z'].includes(key)) && !(clip.spin && key === `r${clip.spin.axis}`))} onChange={values => {
      const frames = clip.frames.map((f, i) => i === index ? { ...f, values } : f);
      if (lockedStart) frames[0] = { ...frames[0], values: { ...frames[0].values, ...Object.fromEntries(Object.keys(values).map(key => [key, lockedStart[key as Property] ?? properties[key as Property][4]])) } };
      patch({ frames }); setProgress(frame.at); setPreview(true);
    }} />}
    {frame.at > 0 && frame.at < 1 && <button type="button" onClick={() => { patch({ frames: clip.frames.filter(f => f !== frame) }); setIndex(0); }}>Удалить кадр</button>}
  </div>;
}
