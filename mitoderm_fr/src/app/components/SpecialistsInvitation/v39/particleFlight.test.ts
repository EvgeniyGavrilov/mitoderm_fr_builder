import { expect, it } from "vitest";
import { createParticleFlight } from "./particleFlight";

it("chooses new paths and speeds on every cycle, independently of frame rate", () => {
  const flight = createParticleFlight(47, 1);
  const first = flight.sample(0);
  const next = flight.sample(first.end + 0.1);
  expect(next.x).not.toBe(first.x);
  expect(next.duration).not.toBe(first.duration);
  expect(next.swayFrequency).not.toBe(first.swayFrequency);
  const direct = createParticleFlight(47, 1).sample(400);
  for (let seconds = first.end + 1; seconds < 400; seconds++) flight.sample(seconds);
  expect(flight.sample(400)).toEqual(direct);
  expect(flight.sample(0)).toEqual(first);
});

it("keeps random flights bounded and preserves the slower background fall", () => {
  const near = createParticleFlight(91, 1), far = createParticleFlight(91, 4);
  expect(far.sample(0).duration).toBe(near.sample(0).duration * 4);
  for (let seed = 0; seed < 100; seed++) {
    const flight = createParticleFlight(seed, 2);
    for (const seconds of [0, 50, 300, 1000]) {
      const sample = flight.sample(seconds);
      expect(sample.travel).toBeGreaterThanOrEqual(0); expect(sample.travel).toBeLessThan(1);
      expect(Math.abs(sample.x)).toBeLessThanOrEqual(0.97);
      expect(sample.duration).toBeGreaterThanOrEqual(64); expect(sample.duration).toBeLessThanOrEqual(116);
    }
  }
});
