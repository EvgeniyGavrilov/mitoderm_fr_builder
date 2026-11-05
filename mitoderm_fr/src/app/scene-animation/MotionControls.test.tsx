import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MotionControls } from './MotionControls';
import { sampleClip, type AnimationClip } from './model';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function Harness() {
  const [clip, setClip] = useState<AnimationClip>({ id: 'test', name: 'Test', duration: 1000, easing: 'linear', frames: [{ at: 0, values: {} }, { at: 1, values: {} }] });
  return <><MotionControls clip={clip} onChange={patch => setClip({ ...clip, ...patch })} /><output data-testid="sample">{JSON.stringify(sampleClip(clip, .25))}</output><output data-testid="clip">{JSON.stringify(clip)}</output></>;
}
it('authors an XZ orbit and ten independent spins', () => {
  render(<Harness />);
  fireEvent.change(screen.getByLabelText('Тип траектории'), { target: { value: 'orbit' } });
  fireEvent.change(screen.getByLabelText('Плоскость'), { target: { value: 'xz' } });
  fireEvent.click(screen.getByLabelText('Отдельное вращение'));
  const sample = JSON.parse(screen.getByTestId('sample').textContent!);
  expect(sample.x).toBeCloseTo(0); expect(sample.z).toBeCloseTo(2); expect(sample.ry).toBe(900);
  expect(screen.getByText(/10 оборотов = 3600°/)).toBeInTheDocument();
});
it('edits spatial handles in all planes, adds a point and closes the path', () => {
  render(<Harness />);
  fireEvent.change(screen.getByLabelText('Тип траектории'), { target: { value: 'bezier' } });
  fireEvent.change(screen.getByLabelText('Координата Z'), { target: { value: '3' } });
  fireEvent.change(screen.getByLabelText('Проекция траектории'), { target: { value: 'xz' } });
  fireEvent.keyDown(screen.getByRole('button', { name: 'Точка 1' }), { key: 'ArrowUp' });
  expect(screen.getByLabelText('Координата Z')).toHaveValue(3.1);
  fireEvent.click(screen.getByText('＋ Разделить сегмент'));
  fireEvent.click(screen.getByLabelText('Замкнуть траекторию'));
  const clip = JSON.parse(screen.getByTestId('clip').textContent!);
  expect(clip.path.nodes).toHaveLength(3); expect(clip.path.closed).toBe(true);
});
it('authors cubic easing using presets, numeric fields and keyboard handles', () => {
  render(<Harness />);
  fireEvent.change(screen.getByLabelText('Режим скорости'), { target: { value: 'bezier' } });
  fireEvent.click(screen.getByRole('button', { name: 'Разгон' }));
  expect(screen.getByLabelText('Безье X1')).toHaveValue(.42);
  fireEvent.keyDown(screen.getByRole('button', { name: 'Ручка скорости 1' }), { key: 'ArrowRight' });
  expect(screen.getByLabelText('Безье X1')).toHaveValue(.43);
  fireEvent.change(screen.getByLabelText('Безье Y1'), { target: { value: '1.5' } });
  expect(JSON.parse(screen.getByTestId('clip').textContent!).timing).toEqual([.43, 1.5, 1, 1]);
});

it('drags a spatial point and a timing handle using their SVG coordinate systems', () => {
  vi.stubGlobal('PointerEvent', MouseEvent);
  render(<Harness />);
  fireEvent.change(screen.getByLabelText('Тип траектории'), { target: { value: 'bezier' } });
  const spatial = screen.getByRole('group', { name: 'Траектория Безье XY' });
  vi.spyOn(spatial, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 300, height: 240 } as DOMRect);
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Точка 1' }), { clientX: 0, clientY: 0 });
  fireEvent.pointerMove(spatial, { clientX: 150, clientY: 120 });
  fireEvent.pointerUp(spatial);
  expect(screen.getByLabelText('Координата X')).toHaveValue(0);
  expect(screen.getByLabelText('Координата Y')).toHaveValue(1);
  fireEvent.change(screen.getByLabelText('Режим скорости'), { target: { value: 'bezier' } });
  const timing = screen.getByRole('group', { name: 'Кривая скорости Безье' });
  vi.spyOn(timing, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 300, height: 300 } as DOMRect);
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Ручка скорости 1' }));
  fireEvent.pointerMove(timing, { clientX: 150, clientY: 120 });
  fireEvent.pointerUp(timing);
  expect(screen.getByLabelText('Безье X1')).toHaveValue(.5);
  expect(screen.getByLabelText('Безье Y1')).toHaveValue(1);
});
