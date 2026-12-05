import { expect, it } from 'vitest';
import { smoothScrollTail } from './smoothScrollTail';

it('softens the last part of an accumulated scroll without overshooting', () => {
  let position = 0;
  const positions: number[] = [];
  for (let i = 0; i < 200 && position !== 100; i++) {
    position = smoothScrollTail(position, 100, 16, 300);
    positions.push(position);
  }
  expect(positions.at(-1)).toBe(100);
  expect(positions.every((value, i) => value <= 100 && (i === 0 || value >= positions[i - 1]))).toBe(true);
  expect(positions[1] - positions[0]).toBeLessThan(positions[0]);
});

it('is symmetric in reverse and independent of frame rate', () => {
  expect(smoothScrollTail(100, 0, 32, 300)).toBeCloseTo(100 - smoothScrollTail(0, 100, 32, 300));
  const once = smoothScrollTail(0, 100, 32, 300);
  const twice = smoothScrollTail(smoothScrollTail(0, 100, 16, 300), 100, 16, 300);
  expect(twice).toBeCloseTo(once);
});

it('does not move on an empty frame and reaches the exact destination', () => {
  expect(smoothScrollTail(20, 100, 0, 300)).toBe(20);
  expect(smoothScrollTail(99.995, 100, 16, 300)).toBe(100);
  expect(smoothScrollTail(20, 100, 16, 0)).toBe(100);
});
