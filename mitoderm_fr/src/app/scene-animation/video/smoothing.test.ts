import { expect, it } from 'vitest';
import { smoothVideoTime } from './smoothing';

it('has the same response at different frame rates and reaches 95% in the configured time', () => {
  const advance = (step: number) => {
    let time = 0;
    for (let elapsed = 0; elapsed < 400; elapsed += step) time = smoothVideoTime(time, 10, step, 400);
    return time;
  };
  expect(advance(10)).toBeCloseTo(9.5);
  expect(advance(20)).toBeCloseTo(advance(10));
});
it('reverses without overshoot, settles exactly and supports disabling', () => {
  const forward = smoothVideoTime(0, 10, 100, 300);
  const reverse = smoothVideoTime(forward, 2, 16, 300);
  expect(reverse).toBeGreaterThan(2); expect(reverse).toBeLessThan(forward);
  expect(smoothVideoTime(0, 10, 0, 300)).toBe(0);
  expect(smoothVideoTime(0, 10, 0, 0)).toBe(10);
  expect(smoothVideoTime(9.999, 10, 16, 300)).toBe(10);
});
