import { clamp } from './model';

export function NumberField({ label, value, min, max, step = .01, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange(value: number): void }) {
  return <label>{label}<input type="number" aria-label={label} value={Number(value.toFixed(4))} min={min} max={max} step={step} onChange={event => { const next = event.target.valueAsNumber; if (Number.isFinite(next)) onChange(clamp(next, min, max)); }} /></label>;
}
