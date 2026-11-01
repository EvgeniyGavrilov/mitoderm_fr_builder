/** Seeded random values, independent of rendering order and frame rate. */
export function particleRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ seed >>> 15, seed | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

/** Each invisible floor-to-top reset starts a new, independently randomized flight. */
export function createParticleFlight(seed: number, depthSlowdown: number) {
  let random = particleRandom(seed);
  const make = (start: number) => {
    const duration = (32 + random() * 26) * depthSlowdown;
    return {
      start, end: start + duration, duration,
      x: random() * 1.94 - 0.97, phase: random() * Math.PI * 2,
      swayFrequency: 0.12 + random() * 0.3, swayAmplitude: 0.025 + random() * 0.055,
      spin: (0.25 + random() * 0.55) * (random() < 0.5 ? -1 : 1),
      glintFrequency: 0.7 + random() * 1.1,
    };
  };
  const initial = () => {
    const state = make(0);
    const offset = random() * state.duration;
    return { ...state, start: -offset, end: state.duration - offset };
  };
  let state = initial();
  return {
    sample(seconds: number) {
      const time = Math.max(0, seconds);
      if (time < state.start) { random = particleRandom(seed); state = initial(); }
      while (time >= state.end) state = make(state.end);
      return { ...state, travel: (time - state.start) / state.duration };
    },
  };
}
