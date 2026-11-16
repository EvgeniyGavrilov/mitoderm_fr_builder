import { expect, it } from 'vitest';
import { contentFlow } from './contentFlow';

it('moves equal content faster through a shorter interval without jumping at the anchor', () => {
  const heights = [2400, 2400, 2400], times = [0, 10, 12];
  expect(contentFlow(heights, times, 5, 800)[0]).toEqual({ scroll: 1200, top: 0 });
  expect(contentFlow(heights, times, 11, 800)[1]).toEqual({ scroll: 1200, top: 0 });
  const before = contentFlow(heights, times, 9.999, 800);
  const boundary = contentFlow(heights, times, 10, 800);
  const after = contentFlow(heights, times, 10.001, 800);
  expect(before[0].top + 800).toBeCloseTo(before[1].top);
  expect(boundary[0]).toEqual({ scroll: 1600, top: -800 });
  expect(boundary[1]).toEqual({ scroll: 0, top: 0 });
  expect(Math.abs(before[1].top - after[1].top)).toBeLessThan(2);
  expect(contentFlow(heights, times, 9.999, 800)).toEqual(before);
});

it('moves short blocks through the viewport without inventing inner scroll', () => {
  expect(contentFlow([400, 800], [0, 1], .5, 800)).toEqual([
    { scroll: 0, top: -400 }, { scroll: 0, top: 400 },
  ]);
});

it('continues the terminal content with page scroll while the video stays at its end', () => {
  const at = (tail: number) => contentFlow([2400, 2400], [0, 10], 10, 800, tail)[1];
  expect(at(0)).toEqual({ scroll: 0, top: 0 });
  expect(at(800)).toEqual({ scroll: 800, top: 0 });
  expect(at(1600)).toEqual({ scroll: 1600, top: 0 });
  expect(at(2000)).toEqual({ scroll: 1600, top: -400 });
  expect(at(2400)).toEqual({ scroll: 1600, top: -800 });
  expect(at(800)).toEqual({ scroll: 800, top: 0 });
});
