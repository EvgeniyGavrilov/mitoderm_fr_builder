/** Optional accumulated-scroll target response. Rate limiting remains the caller's responsibility. */
export function smoothScrollTail(current: number, destination: number, elapsedMs: number, responseMs: number): number {
  if (responseMs <= 0) return destination;
  if (elapsedMs <= 0) return current;
  const next = destination + (current - destination) * Math.exp(-Math.log(20) * elapsedMs / responseMs);
  return Math.abs(destination - next) < 0.01 ? destination : next;
}
