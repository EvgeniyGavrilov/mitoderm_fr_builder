const smooth = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
/** Normalized opening timeline: hinge → extract → bring forward and settle. */
export function envelopePose(progress: number) {
  return {
    flap: smooth(progress / 0.28) * 2.85,
    cardScaleY: 0.54 + 0.46 * smooth((progress - 0.62) / 0.38),
    cardY: 2.4 * smooth((progress - 0.27) / 0.32) * (1 - smooth((progress - 0.62) / 0.38)),
    cardZ: 0.02 + 1.38 * smooth((progress - 0.55) / 0.18),
    envelopeY: -1.05 * smooth((progress - 0.62) / 0.38),
  };
}
