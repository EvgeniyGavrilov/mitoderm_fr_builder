import { afterEach, expect, it, vi } from 'vitest';
import { limitScrollStep, createVideoScrollLimit, type ScrollTimePoint } from './scrollLimit';

const route = [{ scroll: 100, time: 0 }, { scroll: 400, time: 1 }, { scroll: 1000, time: 2 }];
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });
it('eases accumulated motion near its destination without exceeding the rate', () => {
  let position = 0;
  vi.spyOn(performance, 'now').mockReturnValue(0);
  const control = createVideoScrollLimit({ root: null, read: () => position, write: value => { position = value; }, max: () => 1000, height: () => 100, route: () => [{ scroll: 0, time: 0 }, { scroll: 1000, time: 10 }] }, vi.fn(), 1, true, .5);
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, cancelable: true }));
  let previous = 0;
  for (let now = 50; now <= 5000; now += 50) {
    control.tick(now);
    expect(position - previous).toBeGreaterThanOrEqual(0);
    expect(position - previous).toBeLessThanOrEqual(5.000001);
    if (now === 1000) expect(position).toBeLessThan(99);
    previous = position;
  }
  expect(position).toBeCloseTo(100, 2);
  expect(control.tick(5050)).toBe(false);
  control.dispose();
});
it('reverses an eased queue and still stops at a reset anchor', () => {
  let position = 0;
  vi.spyOn(performance, 'now').mockReturnValue(0);
  const points = [{ scroll: 0, time: 0 }, { scroll: 100, time: 1, resetOnEnter: true }, { scroll: 300, time: 3 }];
  const control = createVideoScrollLimit({ root: null, read: () => position, write: value => { position = value; }, max: () => 500, height: () => 100, route: () => points }, vi.fn(), 1, true, .5);
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 300, cancelable: true }));
  for (let now = 50; now <= 5000; now += 50) control.tick(now);
  expect(position).toBeCloseTo(100, 2);
  vi.mocked(performance.now).mockReturnValue(5000);
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: -40, cancelable: true }));
  for (let now = 5050; now <= 8000; now += 50) control.tick(now);
  expect(position).toBeCloseTo(60, 2);
  expect(control.tick(8050)).toBe(false);
  control.dispose();
});
it('limits time across unequal anchor distances in both directions and releases ordinary scrolling outside', () => {
  expect(limitScrollStep(route, 100, 1000, .5)).toBe(250);
  expect(limitScrollStep(route, 400, 1000, .5)).toBe(700);
  expect(limitScrollStep(route, 1000, 100, .5)).toBe(700);
  expect(limitScrollStep(route, 0, 1500, .5)).toBe(250);
  expect(limitScrollStep(route, 1000, 1500, 0)).toBe(1500);
  expect(limitScrollStep(route, 100, 0, 0)).toBe(0);
  expect(limitScrollStep(route, 1500, 0, .5)).toBe(700);
});
it('does not spend video time on holds', () => {
  const held = [{ scroll: 0, time: 0 }, { scroll: 200, time: 0 }, { scroll: 500, time: 1 }];
  expect(limitScrollStep(held, 0, 500, 0)).toBe(200);
  expect(limitScrollStep(held, 500, 0, .5)).toBe(350);
});
function setup(rate = 1, accumulate = true, points: ScrollTimePoint[] = route, initial = 100) {
  const root = document.createElement('div'); document.body.appendChild(root);
  let position = initial;
  const wake = vi.fn();
  vi.spyOn(performance, 'now').mockReturnValue(0);
  const control = createVideoScrollLimit({ root, read: () => position, write: value => { position = value; }, max: () => 2000, route: () => points, height: () => 400 }, wake, rate, accumulate);
  return { root, control, wake, position: () => position, jump: (value: number) => { position = value; root.dispatchEvent(new Event('scroll')); } };
}
it('caps wheel-driven container scrolling, cancels queued forward motion on reverse and releases listeners', () => {
  const { root, control, position, wake } = setup();
  const wheel = new WheelEvent('wheel', { deltaY: 900, bubbles: true, cancelable: true }); root.dispatchEvent(wheel);
  expect(wheel.defaultPrevented).toBe(true); expect(wake).toHaveBeenCalled(); expect(position()).toBe(100);
  control.tick(50); expect(position()).toBe(115);
  root.dispatchEvent(new WheelEvent('wheel', { deltaY: -20, bubbles: true, cancelable: true }));
  control.tick(100); expect(position()).toBe(100);
  control.dispose(); const after = new WheelEvent('wheel', { deltaY: 900, bubbles: true, cancelable: true }); root.dispatchEvent(after);
  expect(after.defaultPrevented).toBe(false);
});
it('handles native scrollbar jumps and keyboard without intercepting editor fields or nested scrolling', () => {
  const { root, control, position, jump } = setup();
  jump(1000); expect(position()).toBe(100); control.tick(50); expect(position()).toBe(115);
  control.reset();
  const editor = document.createElement('div'); editor.className = 'scene-editor'; root.append(editor);
  const wheel = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }); editor.dispatchEvent(wheel); expect(wheel.defaultPrevented).toBe(false);
  const input = document.createElement('input'); root.append(input);
  const key = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }); input.dispatchEvent(key); expect(key.defaultPrevented).toBe(false);
  const page = new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }); root.dispatchEvent(page); expect(page.defaultPrevented).toBe(true);
  const nested = document.createElement('div'); nested.style.overflowY = 'auto'; Object.defineProperties(nested, { clientHeight: { value: 100 }, scrollHeight: { value: 500 } }); root.append(nested);
  const inner = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }); nested.dispatchEvent(inner); expect(inner.defaultPrevented).toBe(false);
  control.dispose();
});
it('treats repeated scrollbar positions as destinations rather than accumulating their distance', () => {
  const { control, position, jump } = setup();
  jump(1000); jump(1000);
  for (let now = 50; now <= 2500; now += 50) control.tick(now);
  expect(position()).toBe(1000); expect(control.tick(2550)).toBe(false); control.dispose();
});
it('handles single-finger gestures and leaves pinch zoom alone', () => {
  const { root, control, position } = setup();
  function touch(type: string, values: number[]) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'touches', { value: values.map(clientY => ({ clientY })) });
    root.dispatchEvent(event); return event;
  }
  touch('touchstart', [200]); expect(touch('touchmove', [100]).defaultPrevented).toBe(true);
  control.tick(50); expect(position()).toBe(115);
  touch('touchstart', [100, 200]); expect(touch('touchmove', [50, 250]).defaultPrevented).toBe(false);
  control.dispose();
});
it('accumulates subpixel movement rather than looping forever when the browser rounds scrollTop', () => {
  let position = 0;
  vi.spyOn(performance, 'now').mockReturnValue(0);
  const control = createVideoScrollLimit({ root: null, read: () => position, write: value => { position = Math.round(value); }, max: () => 200, height: () => 100, route: () => [{ scroll: 0, time: 0 }, { scroll: 100, time: 100 }] }, vi.fn());
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, cancelable: true }));
  for (let now = 16; now <= 1100; now += 16) control.tick(now);
  expect(position).toBe(1); expect(control.tick(1120)).toBe(false); control.dispose();
});

it.each([.5, 2, 3])('caps forward and reverse movement at %sx', rate => {
  const { root, control, position } = setup(rate);
  root.dispatchEvent(new WheelEvent('wheel', { deltaY: 900, bubbles: true, cancelable: true }));
  control.tick(50); expect(position()).toBeCloseTo(100 + 15 * rate);
  control.tick(100); expect(position()).toBeCloseTo(100 + 30 * rate);
  vi.mocked(performance.now).mockReturnValue(100);
  root.dispatchEvent(new WheelEvent('wheel', { deltaY: -900, bubbles: true, cancelable: true }));
  control.tick(150); expect(position()).toBeCloseTo(100 + 15 * rate);
  control.dispose();
});

it('discards queued overshoot at both route ends and allows new input to leave', () => {
  const { root, control, position } = setup(3);
  const wheel = (deltaY: number) => {
    const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }); root.dispatchEvent(event); return event;
  };
  for (let i = 0; i < 20; i++) wheel(2000);
  for (let now = 50; now <= 1500; now += 50) control.tick(now);
  expect(position()).toBe(1000); expect(control.tick(1550)).toBe(false);
  expect(wheel(100).defaultPrevented).toBe(false);
  vi.mocked(performance.now).mockReturnValue(1600);
  wheel(-2000);
  for (let now = 1650; now <= 3000; now += 50) control.tick(now);
  expect(position()).toBe(100); expect(control.tick(3050)).toBe(false);
  expect(wheel(-100).defaultPrevented).toBe(false);
  control.dispose();
});
it('also discards scrollbar and keyboard destinations beyond the final anchor', () => {
  const { root, control, position, jump } = setup(3);
  jump(2000);
  root.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
  for (let now = 50; now <= 1500; now += 50) control.tick(now);
  expect(position()).toBe(1000); expect(control.tick(1600)).toBe(false); control.dispose();
});
it('without accumulation discards excess input after a frame instead of coasting', () => {
  const { root, control, position } = setup(2, false);
  for (let i = 0; i < 20; i++) root.dispatchEvent(new WheelEvent('wheel', { deltaY: 2000, bubbles: true, cancelable: true }));
  expect(control.tick(50)).toBe(false); expect(position()).toBe(130);
  control.tick(500); expect(position()).toBe(130);
  vi.mocked(performance.now).mockReturnValue(500);
  root.dispatchEvent(new WheelEvent('wheel', { deltaY: -2000, bubbles: true, cancelable: true }));
  control.tick(525); expect(position()).toBe(115); expect(control.tick(550)).toBe(false);
  control.dispose();
});

it('keeps fractional coordinates with accumulation disabled on a rounding scroll container', () => {
  let position = 0;
  vi.spyOn(performance, 'now').mockReturnValue(0);
  const control = createVideoScrollLimit({ root: null, read: () => position, write: value => { position = Math.round(value); }, max: () => 200, height: () => 100, route: () => [{ scroll: 0, time: 0 }, { scroll: 100, time: 100 }] }, vi.fn(), 1, false);
  for (let now = 0; now < 1000; now += 16) {
    vi.mocked(performance.now).mockReturnValue(now);
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 1, cancelable: true }));
    expect(control.tick(now + 16)).toBe(false);
  }
  expect(position).toBe(1); expect(control.tick(2000)).toBe(false); control.dispose();
});

it('spends frame time across custom, inherited and unlimited segments in both directions', () => {
  const points = [{ scroll: 0, time: 0 }, { scroll: 300, time: 3, maxRate: .5 }, { scroll: 500, time: 4, maxRate: null }, { scroll: 800, time: 10 }];
  // 100 px at global 2x takes .5 s; remaining .5 s advances .25 s in the slow segment.
  expect(limitScrollStep(points, 200, 800, 1, 2)).toBeCloseTo(350);
  // Unlimited last segment costs no time, then .5 s moves .25 s backwards.
  expect(limitScrollStep(points, 800, 0, .5, 2)).toBeCloseTo(450);
  expect(limitScrollStep(points, 300, 800, 2, 2)).toBe(800);
  expect(limitScrollStep(points, 500, 0, 2.5, 2)).toBeCloseTo(200);
  expect(limitScrollStep(points, 500, 800, 0, 2)).toBe(800);
  expect(limitScrollStep(points, 300, 0, .5, 2)).toBeCloseTo(200);
});
it('does not let an unlimited segment skip a subsequent capped segment', () => {
  const points = [{ scroll: 0, time: 0, maxRate: null }, { scroll: 100, time: 1, maxRate: .5 }, { scroll: 200, time: 2 }];
  expect(limitScrollStep(points, 0, 200, .1, 3)).toBeCloseTo(105);
  expect(limitScrollStep(points, 0, 200, 0, 3)).toBe(100);
});

it('stops at the first reset anchor even across unlimited segments, then accepts fresh input', () => {
  const points = [{ scroll: 0, time: 0, maxRate: null }, { scroll: 300, time: 1, maxRate: null, resetOnEnter: true }, { scroll: 600, time: 2, maxRate: null, resetOnEnter: true }, { scroll: 900, time: 3 }];
  const { root, control, position } = setup(100, true, points, 0);
  const wheel = (deltaY: number) => root.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
  for (let i = 0; i < 20; i++) wheel(2000);
  expect(control.tick(50)).toBe(false); expect(position()).toBe(300);
  control.tick(100); expect(position()).toBe(300);
  vi.mocked(performance.now).mockReturnValue(100); wheel(2000);
  expect(control.tick(150)).toBe(false); expect(position()).toBe(600);
  vi.mocked(performance.now).mockReturnValue(150); wheel(2000);
  control.tick(200); expect(position()).toBe(900);
  vi.mocked(performance.now).mockReturnValue(200); wheel(-2000);
  control.tick(250); expect(position()).toBe(600);
  vi.mocked(performance.now).mockReturnValue(250); wheel(-2000);
  control.tick(300); expect(position()).toBe(300); control.dispose();
});
it('drops inherited backlog at entry to a non-accumulating interval, while custom true overrides global false', () => {
  const points = [{ scroll: 0, time: 0, accumulate: true }, { scroll: 300, time: 1, accumulate: false }, { scroll: 600, time: 2 }, { scroll: 900, time: 3 }];
  const { root, control, position } = setup(1, false, points, 0);
  const wheel = () => root.dispatchEvent(new WheelEvent('wheel', { deltaY: 2000, bubbles: true, cancelable: true }));
  wheel(); expect(control.tick(50)).toBe(true); expect(position()).toBe(15);
  for (let now = 100; now <= 1500; now += 50) control.tick(now);
  expect(position()).toBeCloseTo(300); expect(control.tick(1550)).toBe(false);
  vi.mocked(performance.now).mockReturnValue(1550); wheel();
  expect(control.tick(1600)).toBe(false); expect(position()).toBeCloseTo(315);
  control.tick(2000); expect(position()).toBeCloseTo(315); control.dispose();
});
it('resets scrollbar jumps at the anchor rather than their requested destination', () => {
  const points = [{ scroll: 0, time: 0 }, { scroll: 300, time: 1, resetOnEnter: true }, { scroll: 900, time: 3 }];
  const { control, position, jump } = setup(100, true, points, 0);
  jump(1500); expect(position()).toBe(0); control.tick(50); expect(position()).toBe(300);
  expect(control.tick(100)).toBe(false); control.dispose();
});

it('can leave a fractional reset anchor when the browser rounds scrollTop', () => {
  let position = 0;
  vi.spyOn(performance, 'now').mockReturnValue(0);
  const points = [{ scroll: 0, time: 0, maxRate: null }, { scroll: 100.4, time: 1, maxRate: null, resetOnEnter: true }, { scroll: 200, time: 2 }];
  const control = createVideoScrollLimit({ root: null, read: () => position, write: next => { position = Math.round(next); }, max: () => 500, height: () => 100, route: () => points }, vi.fn());
  const wheel = () => window.dispatchEvent(new WheelEvent('wheel', { deltaY: 500, cancelable: true }));
  wheel(); control.tick(50); expect(position).toBe(100);
  vi.mocked(performance.now).mockReturnValue(50); wheel(); control.tick(100); expect(position).toBe(200);
  control.dispose();
});

it('optionally keeps the same scroll cap on a frozen video frame, honoring direction and interval overrides', () => {
  const points = [{ scroll: 0, time: 0 }, { scroll: 600, time: 2, holdPixelsPerSecond: 300 }, { scroll: 2400, time: 2 }];
  expect(limitScrollStep(points, 600, 2400, 1)).toBe(900);
  expect(limitScrollStep(points, 2400, 600, 1)).toBe(2100);
  expect(limitScrollStep(points, 450, 2400, 1)).toBe(750); // Shared budget across moving video and wait.
  expect(limitScrollStep(points, 750, 0, 1)).toBe(450);
  expect(limitScrollStep(points, 600, 2400, 1, 2)).toBe(1200);
  expect(limitScrollStep(points.map(point => ({ ...point, maxRate: .5 })), 600, 2400, 1, 2)).toBe(750);
  expect(limitScrollStep(points.map(point => ({ ...point, maxRate: null })), 600, 2400, 1)).toBe(2400);
  const uncapped = points.map(({ holdPixelsPerSecond, ...point }) => point);
  expect(limitScrollStep(uncapped, 600, 2400, 0)).toBe(2400);
  // The presentation exit remains free after the text itself has finished.
  expect(limitScrollStep([...points, { scroll: 3200, time: 2 }], 2400, 3200, 0)).toBe(3200);
});

it.each([true, false])('caps queued wheel input on a frozen frame with accumulation=%s and releases it on disposal', accumulate => {
  const points: ScrollTimePoint[] = [
    { scroll: 0, time: 0 },
    { scroll: 600, time: 2, holdPixelsPerSecond: 300, maxRate: .5 },
    { scroll: 1200, time: 2, resetOnEnter: true },
    { scroll: 1500, time: 3 },
  ];
  const { root, control, position } = setup(2, accumulate, points, 600);
  try {
    root.dispatchEvent(new WheelEvent('wheel', { deltaY: 1200, bubbles: true, cancelable: true }));
    control.tick(50); expect(position()).toBe(607.5);
    control.tick(100); expect(position()).toBe(accumulate ? 615 : 607.5);
    root.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    control.tick(150);
    expect(position()).toBeLessThan(accumulate ? 615 : 607.5);
    control.reset();
    root.dispatchEvent(new WheelEvent('wheel', { deltaY: 1200, bubbles: true, cancelable: true }));
    for (let time = 200; time < 6000; time += 50) control.tick(time);
    expect(position()).toBeLessThanOrEqual(1200);
    if (accumulate) expect(position()).toBe(1200);
  } finally { control.dispose(); }
  const after = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
  root.dispatchEvent(after); expect(after.defaultPrevented).toBe(false);
});
