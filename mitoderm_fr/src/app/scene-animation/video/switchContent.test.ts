import { expect, it } from 'vitest';
import { switchContentTarget, switchContentAtOffset } from './switchContent';

it('keeps the full content window pinned and switches exactly at the next anchor in both directions', () => {
  const heights = [2400, 1600, 2000], times = [2, 4, 10], height = 800;
  const at = (time: number) => {
    const target = switchContentTarget(heights, times, time, height);
    return switchContentAtOffset(heights, target.active, target.offset, height);
  };
  expect(at(1)[0]).toEqual({ scroll: 0, top: 0 });
  expect(at(3)[0]).toEqual({ scroll: 800, top: 0 });
  expect(at(3.999)[0].scroll).toBeCloseTo(1599.2);
  expect(at(4)).toEqual([{ scroll: 1600, top: -800 }, { scroll: 0, top: 0 }, { scroll: 0, top: 800 }]);
  expect(at(7)[1]).toEqual({ scroll: 400, top: 0 });
  expect(at(10)[2]).toEqual({ scroll: 0, top: 0 });
  expect(at(3)[0]).toEqual({ scroll: 800, top: 0 });
});

it('pins a terminal anchor at the exact video end without a zero-length NaN offset', () => {
  const target = switchContentTarget([1600, 2000], [0, 10], 10, 800, 0, 10);
  expect(target).toEqual({ active: 1, offset: 0 });
  expect(switchContentAtOffset([1600, 2000], target.active, target.offset, 800)[1]).toEqual({ scroll: 0, top: 0 });
});

it('leaves short text still and scrolls the terminal text to completion before exiting', () => {
  expect(switchContentTarget([400, 2400], [0, 1], .5, 800)).toEqual({ active: 0, offset: 0 });
  const target = switchContentTarget([400, 2400], [0, 1], 1, 800, 2000);
  expect(switchContentAtOffset([400, 2400], target.active, target.offset, 800)[1]).toEqual({ scroll: 1600, top: -400 });
});
