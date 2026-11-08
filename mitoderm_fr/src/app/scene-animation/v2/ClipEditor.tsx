import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, Plus, Square } from 'lucide-react';
import * as Switch from '@radix-ui/react-switch';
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
  const [percentDuration, setPercentDuration] = useState(false);
  const [durationInput, setDurationInput] = useState<string | null>(null);
  const [progressInput, setProgressInput] = useState<string | null>(null);
  const progressValue = Math.round(progress * (percentDuration ? 100 : clip.duration));
  const progressLabel = `${progressValue}${percentDuration ? '%' : ' ms'}`;
  const frame = clip.frames[Math.min(index, clip.frames.length - 1)];
  const startSignature = JSON.stringify(lockedStart);
  useEffect(() => { if (lockedStart) setClip(previous => rebaseClip(previous, lockedStart)); }, [startSignature]);
  const motionClip = useMemo(() => lockedStart ? rebaseClip(clip, lockedStart) : clip, [clip, lockedStart]);
  const patch = (next: Partial<AnimationClip>) => { setClip({ ...clip, ...next }); setPlaying(false); };
  function commitProgress() {
    const value = progressInput?.trim();
    setProgressInput(null);
    if (!value || !Number.isFinite(Number(value))) return;
    setProgress(clamp(Number(value) / (percentDuration ? 100 : clip.duration)));
    setPlaying(false); setPreview(true);
  }
  useEffect(() => { setProgressInput(null); }, [progress, clip.duration, percentDuration, previewReset]);
  function commitDuration() {
    const value = durationInput?.trim();
    setDurationInput(null);
    if (!value || !Number.isFinite(Number(value))) return clip;
    const duration = clamp(Number(value), 16, 600000);
    if (duration === clip.duration) return clip;
    const next = { ...clip, duration };
    setClip(next); setPlaying(false);
    return next;
  }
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
    <label>Название анимации<input aria-label="Название анимации" value={clip.name} maxLength={120} onChange={event => patch({ name: event.target.value })} /></label>
    <p className="scene-editor__muted">Для скролла скорость задают якоря; длительность используется при воспроизведении и событиях.</p>
    <div className="scene-v2__sticky" aria-label="Время и ключевые кадры">
      <div className="scene-editor__transport scene-v2__transport" role="group" aria-label="Управление предпросмотром">
        <button type="button" className="scene-v2__transport-icon scene-v2__play" aria-label={playing ? 'Пауза' : 'Проиграть'} title={playing ? 'Пауза' : 'Проиграть'} aria-pressed={playing} onClick={() => { if (progress === 1) setProgress(0); setPreview(true); setPlaying(!playing); }}>{playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}</button>
        <button type="button" className="scene-v2__transport-icon scene-v2__stop" aria-label="Завершить просмотр" title="Завершить просмотр" onClick={() => { setPlaying(false); setPreview(false); onStop(); }}><Square size={14} aria-hidden="true" /></button>
        <button type="button" className="scene-v2__transport-icon scene-v2__add-frame" aria-label="Добавить ключевой кадр" title="Добавить ключевой кадр в текущей позиции" disabled={clip.frames.length >= 100 || clip.frames.some(f => Math.abs(f.at - progress) < .001)} onClick={() => { const frames = [...clip.frames, { at: progress, values: sampleClip(clip, progress) }].sort((a, b) => a.at - b.at); patch({ frames }); setIndex(frames.findIndex(f => f.at === progress)); }}><Plus size={16} aria-hidden="true" /></button>
        <span className="scene-v2__progress-slider">
          <input aria-label="Прогресс кадра" aria-valuetext={progressLabel} type="range" min={0} max={1} step={.001} value={progress} onChange={event => { setProgress(Number(event.target.value)); setPlaying(false); setPreview(true); }} />
          <span className="scene-v2__frame-marks" role="group" aria-label="Ключевые кадры на полосе">
            {clip.frames.map((f, i) => {
              const value = Number((f.at * (percentDuration ? 100 : clip.duration)).toFixed(percentDuration ? 2 : 0));
              return <button key={i} type="button" className="scene-v2__frame-mark" style={{ left: `${f.at * 100}%` }} aria-label={`Кадр ${i + 1}: ${value} ${percentDuration ? '%' : 'ms'}${i === 0 && lockedStart ? ', начало заблокировано' : ''}`} aria-pressed={frame === f} title={`${value} ${percentDuration ? '%' : 'ms'}`} onClick={() => { setIndex(i); setProgress(f.at); setPlaying(false); setPreview(true); }}>
                <span className="scene-v2__frame-tick" aria-hidden="true" /><span className="scene-v2__frame-value">{value}</span>
              </button>;
            })}
          </span>
          <output className="scene-v2__progress-thumb-label" aria-hidden="true" style={{ left: `${progress * 100}%`, transform: `translateX(-${progress * 100}%)` }}>{progressValue}</output>
        </span>
        <span className="scene-v2__duration" title={percentDuration ? `Полная длительность: 100% = ${clip.duration} ms. Для изменения времени переключитесь на ms.` : 'Полная длительность анимации'}>
          <input className="scene-v2__duration-value" type="number" aria-label={percentDuration ? 'Полная длительность, %' : 'Длительность, мс'} value={percentDuration ? 100 : durationInput ?? clip.duration} readOnly={percentDuration} min={percentDuration ? 100 : 16} max={percentDuration ? 100 : 600000} step={percentDuration ? 1 : 50}
            onChange={event => { if (!percentDuration) setDurationInput(event.target.value); }} onBlur={commitDuration}
            onKeyDown={event => {
              if (event.key === 'Enter') { event.preventDefault(); commitDuration(); event.currentTarget.blur(); }
              if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setDurationInput(null); }
            }} />
          <Switch.Root className="scene-v2__unit-switch" dir="ltr" aria-label="Единицы длительности: ms / %" title={percentDuration ? 'Сейчас %. Переключить на ms' : 'Сейчас ms. Переключить на %'} checked={percentDuration} onCheckedChange={value => { commitProgress(); commitDuration(); setPercentDuration(value); }}>
            <span className="scene-v2__unit-window" aria-hidden="true"><span className="scene-v2__unit-strip"><span>ms</span><span>%</span></span></span>
          </Switch.Root>
        </span>
      </div>
    </div>
    <div className="scene-editor__toolbar"><button type="button" disabled={!clip.name.trim()} onClick={() => onSave(commitDuration())}>{lockedStart ? 'Сохранить и применить шаг' : 'Сохранить пресет'}</button><button type="button" onClick={onCancel}>Отменить редактирование</button></div>
    <label>Текущий прогресс, {percentDuration ? '%' : 'ms'}
      <input type="number" aria-label={`Текущий прогресс, ${percentDuration ? '%' : 'ms'}`} min={0} max={percentDuration ? 100 : clip.duration} step={percentDuration ? .1 : 1}
        value={progressInput ?? Number((progress * (percentDuration ? 100 : clip.duration)).toFixed(2))}
        onFocus={() => setPlaying(false)} onChange={event => setProgressInput(event.target.value)} onBlur={commitProgress}
        onKeyDown={event => {
          if (event.key === 'Enter') { event.preventDefault(); commitProgress(); event.currentTarget.blur(); }
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setProgressInput(null); }
        }} />
    </label>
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
