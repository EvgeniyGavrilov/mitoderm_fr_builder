/** Distances are outer-scroll pixels; speed is content pixels per outer pixel. */
export function planIndependentSection(videoDistance: number, contentHeight: number, viewportHeight: number, speed: number, exitDistance: number) {
  const contentRange = Math.max(0, contentHeight - viewportHeight);
  const readyDistance = Math.max(videoDistance, contentRange / speed);
  return { videoDistance, contentRange, readyDistance, exitDistance, distance: readyDistance + exitDistance };
}
export type IndependentSection = ReturnType<typeof planIndependentSection>;

export function sampleIndependentSection(plan: IndependentSection, distance: number, speed: number) {
  const local = Math.max(0, distance);
  return {
    videoDistance: Math.min(plan.videoDistance, local),
    contentOffset: Math.min(plan.contentRange, local * speed) + Math.min(plan.exitDistance, Math.max(0, local - plan.readyDistance)),
    progress: plan.readyDistance > 0 ? Math.min(1, local / plan.readyDistance) : local > 0 ? 1 : 0,
  };
}
