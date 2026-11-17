/** Exponential response: closes 95% of the gap in responseMs, independent of frame rate.
 * A sub-frame remainder snaps to the destination so a resting video needs no RAF loop.
 */
export function smoothVideoTime(current: number, destination: number, elapsedMs: number, responseMs: number): number {
  if (responseMs <= 0) return destination;
  const next = destination + (current - destination) * Math.exp(-Math.log(20) * Math.max(0, elapsedMs) / responseMs);
  return Math.abs(destination - next) < .004 ? destination : next;
}

/** Smooth one shared document offset, never independent section transforms. */
export function smoothContentOffset(current: number, destination: number, elapsedMs: number, responseMs: number): number {
  if (responseMs <= 0) return destination;
  const next = destination + (current - destination) * Math.exp(-Math.log(20) * Math.max(0, elapsedMs) / responseMs);
  return Math.abs(destination - next) < .25 ? destination : next;
}
