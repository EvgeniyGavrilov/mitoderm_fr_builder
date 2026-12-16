import { expect, it } from 'vitest';
import { createAdaptiveFrameRate } from './adaptiveFrameRate';

it('degrades only after sustained lateness and recovers with hysteresis', () => {
  const adaptive = createAdaptiveFrameRate(24);
  for (let now = 0; now <= 1000; now += 100) adaptive.sample(.3, now);
  expect(adaptive.current).toBe(24);
  for (let now = 1100; now <= 3000; now += 100) adaptive.sample(.3, now);
  expect(adaptive.current).toBeCloseTo(19.2);
  for (let now = 3100; now <= 5000; now += 100) adaptive.sample(0, now);
  expect(adaptive.current).toBeCloseTo(19.2);
  for (let now = 5100; now <= 12000; now += 100) adaptive.sample(0, now);
  expect(adaptive.current).toBe(24);
});

it('never exceeds the source or drops below the resource floor', () => {
  const adaptive = createAdaptiveFrameRate(4);
  for (let now = 0; now <= 5000; now += 100) adaptive.sample(.8, now);
  expect(adaptive.current).toBe(4);
  adaptive.sample(0, 20000);
  expect(adaptive.current).toBe(4);
});
