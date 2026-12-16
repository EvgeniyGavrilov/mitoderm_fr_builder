export function createAdaptiveFrameRate(sourceFps: number) {
  const maximum = Math.max(4, sourceFps), minimum = Math.min(4, maximum);
  let current = maximum, average = 0, badSince: number | undefined, goodSince: number | undefined, changedAt = 0;
  return {
    get current() { return current; },
    sample(lateRatio: number, now: number) {
      const ratio = Math.max(0, Math.min(1, lateRatio));
      average = average * .9 + ratio * .1;
      if (average > .2) { badSince ??= now; goodSince = undefined; }
      else if (average < .05) { goodSince ??= now; badSince = undefined; }
      else { badSince = undefined; goodSince = undefined; }
      if (badSince !== undefined && now - badSince >= 2000 && now - changedAt >= 2000 && current > minimum) {
        current = Math.max(minimum, current * .8); changedAt = now; badSince = undefined; average = 0;
      } else if (goodSince !== undefined && now - goodSince >= 8000 && now - changedAt >= 8000 && current < maximum) {
        current = Math.min(maximum, current * 1.25); changedAt = now; goodSince = undefined; average = 0;
      }
    },
    reset() { average = 0; badSince = undefined; goodSince = undefined; },
  };
}
