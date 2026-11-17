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
import { smoothContentOffset } from './smoothing';

it('smooths document pixels in both directions independently of frame rate and settles exactly', () => {
  const step = smoothContentOffset(0, 1000, 16, 160);
  expect(step).toBeGreaterThan(0); expect(step).toBeLessThan(1000);
  expect(smoothContentOffset(step, 1000, 16, 160)).toBeCloseTo(smoothContentOffset(0, 1000, 32, 160));
  expect(smoothContentOffset(1000, 0, 16, 160)).toBeCloseTo(1000 - step);
  expect(smoothContentOffset(step, 1000, 2000, 160)).toBe(1000);
  expect(smoothContentOffset(0, 1000, 0, 0)).toBe(1000);
});
