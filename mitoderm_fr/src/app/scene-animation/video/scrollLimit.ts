import { smoothScrollTail } from './smoothScrollTail';

/** maxRate belongs to the outgoing interval: absent = global, null = unlimited. */
export interface ScrollTimePoint { scroll: number; time: number; maxRate?: number | null; accumulate?: boolean; resetOnEnter?: boolean; holdPixelsPerSecond?: number }
/** Spend real time on each crossed interval, including when reversing across a boundary. */
export function limitScrollStep(points: ScrollTimePoint[], from: number, to: number, seconds: number, globalRate = 1) {
  let budget = Math.max(0, seconds);
  const forward = to >= from, low = Math.min(from, to), high = Math.max(from, to);
  for (let step = 0; step < points.length - 1; step++) {
    const i = forward ? step : points.length - 2 - step;
    const a = points[i], b = points[i + 1];
    const left = Math.max(low, a.scroll), right = Math.min(high, b.scroll);
    if (right <= left) continue;
    const rate = a.maxRate === undefined ? globalRate : a.maxRate;
    // An optional density keeps limiting content while media time is stationary.
    // It does not invent video time, and never changes a moving interval's slope.
    const timeSpan = Math.abs(b.time - a.time);
    const secondsPerPixel = timeSpan > 0 ? timeSpan / (b.scroll - a.scroll) : a.holdPixelsPerSecond && a.holdPixelsPerSecond > 0 ? 1 / a.holdPixelsPerSecond : 0;
    const cost = rate === null ? 0 : (right - left) * secondsPerPixel / rate;
    if (cost > budget + 1e-12) {
      const start = forward ? left : right, end = forward ? right : left;
      return start + (end - start) * budget / cost;
    }
    budget = Math.max(0, budget - cost);
  }
  return to;
}
interface ScrollDriver {
  root: HTMLElement | null;
  read(): number; write(position: number): void; max(): number; height(): number;
  route(): ScrollTimePoint[];
}
/** Uses the runtime's RAF, so disabling/unmounting cannot leave a second animation loop. */
export function createVideoScrollLimit(driver: ScrollDriver, wake: () => void, maxVideoRate = 1, accumulate = true, tailFactor = 0) {
  let accepted = driver.read(), requested: number | null = null, previous = 0, touchY: number | null = null;
  let disposed = false, intended = accepted, inputDirection = 0;
  let reachedBoundary: number | null = null, tailResponseMs = 0;
  const routeDestination = (points: ScrollTimePoint[], from: number, to: number) =>
    to > from ? Math.min(to, points.at(-1)!.scroll) : Math.max(to, points[0].scroll);
  const accumulatesAt = (points: ScrollTimePoint[], position: number, direction: number) => {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i].scroll, b = points[i + 1].scroll;
      if (direction > 0 ? position >= a && position < b : position > a && position <= b) return points[i].accumulate ?? accumulate;
    }
    return accumulate;
  };
  function destinationWithinBoundaries(points: ScrollTimePoint[], from: number, to: number) {
    const direction = Math.sign(to - from);
    const destination = routeDestination(points, from, to);
    let previousPolicy = accumulatesAt(points, from, direction);
    for (let step = 0; step < points.length; step++) {
      const point = points[direction > 0 ? step : points.length - 1 - step];
      // Starting on a boundary is fresh input, not another entry into that anchor.
      if (direction > 0 ? point.scroll <= from || point.scroll > destination : point.scroll >= from || point.scroll < destination) continue;
      const nextPolicy = accumulatesAt(points, point.scroll, direction);
      if (point.resetOnEnter || previousPolicy && !nextPolicy) return point.scroll;
      previousPolicy = nextPolicy;
    }
    return destination;
  }
  const write = (position: number) => { accepted = position; driver.write(position); accepted = driver.read(); };
  function queue(delta: number, absolute = false) {
    if (!delta) return false;
    if (requested !== null && Math.sign(delta) !== Math.sign(requested - accepted)) requested = null;
    const points = driver.route();
    const origin = reachedBoundary !== null && Math.abs(reachedBoundary - accepted) < 1 ? reachedBoundary : accepted;
    const accumulateHere = accumulatesAt(points, origin, Math.sign(delta));
    const destination = Math.max(0, Math.min(driver.max(), (absolute ? accepted : !accumulateHere ? origin : requested ?? origin) + delta));
    if (!(Math.max(origin, destination) > points[0].scroll && Math.min(origin, destination) < points.at(-1)!.scroll)) { requested = null; return false; }
    if (requested === null) {
      previous = performance.now();
      // Retain only fractional browser rounding, never an unconsumed scroll command.
      if (accumulateHere || inputDirection !== Math.sign(delta) || Math.abs(intended - origin) > 1) intended = origin;
    }
    inputDirection = Math.sign(delta);
    // A command crossing a video boundary ends there. Fresh input can leave normally.
    requested = destinationWithinBoundaries(points, origin, destination);
    const distance = Math.abs(requested - origin);
    const oneSecond = Math.abs(limitScrollStep(points, origin, requested, 1, maxVideoRate) - origin);
    tailResponseMs = oneSecond > 0 ? 1000 * tailFactor * distance / oneSecond : 0;
    wake(); return true;
  }
  function eligible(event: Event) {
    const target = event.target;
    if (!(target instanceof Element)) return !driver.root;
    if (target.closest('.scene-editor,[data-editor-tools],input,textarea,select,[contenteditable="true"]')) return false;
    if (driver.root && !driver.root.contains(target)) return false;
    for (let node: Element | null = target; node && node !== driver.root && node !== document.body && node !== document.documentElement; node = node.parentElement) {
      const css = getComputedStyle(node);
      if (/(auto|scroll)/.test(css.overflowY || css.overflow) && node.scrollHeight > node.clientHeight + 1) return false;
    }
    return true;
  }
  const wheel = (event: WheelEvent) => {
    if (event.defaultPrevented || !event.cancelable || event.ctrlKey || !eligible(event) || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    accepted = driver.read();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? driver.height() : 1);
    if (queue(delta)) event.preventDefault();
  };
  const key = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || !eligible(event) || (event.target instanceof Element && event.target.closest('button,a'))) return;
    const delta = { ArrowDown: 40, ArrowUp: -40, PageDown: driver.height() * .9, PageUp: -driver.height() * .9, ' ': driver.height() * .9 * (event.shiftKey ? -1 : 1), Home: -driver.max(), End: driver.max() }[event.key];
    if (delta === undefined) return;
    accepted = driver.read(); if (queue(delta)) event.preventDefault();
  };
  const touchStart = (event: TouchEvent) => { touchY = event.touches.length === 1 && eligible(event) ? event.touches[0].clientY : null; };
  const touchMove = (event: TouchEvent) => {
    if (touchY === null || event.touches.length !== 1) { touchY = null; return; }
    const next = event.touches[0].clientY, delta = touchY - next; touchY = next;
    if (!event.cancelable || !eligible(event)) return;
    accepted = driver.read(); if (queue(delta)) event.preventDefault();
  };
  const scroll = (event: Event) => {
    if (driver.root ? event.target !== driver.root : event.target !== window && event.target !== document && event.target !== document.documentElement && event.target !== document.body) return;
    const position = driver.read(), delta = position - accepted;
    if (Math.abs(delta) < .01) return;
    // Scrollbar dragging, browser navigation and non-cancelable touch inertia use the same bound.
    if (queue(delta, true)) write(accepted); else { accepted = position; requested = null; }
  };
  window.addEventListener('wheel', wheel, { passive: false });
  window.addEventListener('keydown', key);
  window.addEventListener('touchstart', touchStart, { passive: true });
  window.addEventListener('touchmove', touchMove, { passive: false });
  window.addEventListener('scroll', scroll, true);
  return {
    tick(now: number) {
      if (disposed || requested === null) return false;
      const points = driver.route();
      const direction = Math.sign(requested - intended);
      const accumulateHere = accumulatesAt(points, intended, direction);
      requested = destinationWithinBoundaries(points, intended, requested);
      const elapsed = Math.max(0, Math.min(64, now - previous));
      const target = accumulateHere && tailFactor > 0 ? smoothScrollTail(intended, requested, elapsed, tailResponseMs) : requested;
      const next = limitScrollStep(points, intended, target, elapsed / 1000, maxVideoRate);
      previous = now; intended = next; write(next);
      reachedBoundary = next === requested && points.some(point => point.scroll === next) ? next : null;
      if (!accumulateHere || !accumulatesAt(points, next, direction) || next === requested || Math.abs(accepted - requested) < .01) requested = null;
      return requested !== null;
    },
    reset() { accepted = driver.read(); intended = accepted; requested = null; touchY = null; inputDirection = 0; reachedBoundary = null; },
    dispose() {
      disposed = true; requested = null;
      window.removeEventListener('wheel', wheel); window.removeEventListener('keydown', key);
      window.removeEventListener('touchstart', touchStart); window.removeEventListener('touchmove', touchMove); window.removeEventListener('scroll', scroll, true);
    },
  };
}
