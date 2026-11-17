import { expect, it } from 'vitest';
import { planIndependentSection, sampleIndependentSection } from './independentScroll';

it('holds video at the interval end until long content completes at its own speed', () => {
  const plan = planIndependentSection(600, 3200, 800, .5, 0);
  expect(plan.distance).toBe(4800);
  expect(sampleIndependentSection(plan, 600, .5)).toMatchObject({ videoDistance: 600, contentOffset: 300, progress: .125 });
  expect(sampleIndependentSection(plan, 2400, .5)).toMatchObject({ videoDistance: 600, contentOffset: 1200, progress: .5 });
  expect(sampleIndependentSection(plan, 4800, .5)).toMatchObject({ videoDistance: 600, contentOffset: 2400, progress: 1 });
  expect(sampleIndependentSection(plan, 2400, .5).contentOffset).toBe(1200);
});

it('keeps finished content in its last position until the video completes', () => {
  const plan = planIndependentSection(2400, 1200, 800, 2, 800);
  expect(plan.readyDistance).toBe(2400); expect(plan.distance).toBe(3200);
  expect(sampleIndependentSection(plan, 200, 2).contentOffset).toBe(400);
  expect(sampleIndependentSection(plan, 1200, 2)).toMatchObject({ videoDistance: 1200, contentOffset: 400 });
  expect(sampleIndependentSection(plan, 2400, 2).contentOffset).toBe(400);
  expect(sampleIndependentSection(plan, 2800, 2).contentOffset).toBe(800);
});

it('supports short content, legacy end markers, clamping and dimension changes', () => {
  expect(sampleIndependentSection(planIndependentSection(600, 400, 800, 1, 0), 300, 1).contentOffset).toBe(0);
  expect(planIndependentSection(0, 2400, 800, 1, 800).distance).toBe(2400);
  expect(planIndependentSection(600, 2400, 500, 1, 0).distance).toBe(1900);
  const plan = planIndependentSection(600, 2400, 800, 1, 800);
  expect(sampleIndependentSection(plan, -100, 1)).toEqual({ videoDistance: 0, contentOffset: 0, progress: 0 });
  expect(sampleIndependentSection(plan, 10000, 1)).toEqual({ videoDistance: 600, contentOffset: 2400, progress: 1 });
});
