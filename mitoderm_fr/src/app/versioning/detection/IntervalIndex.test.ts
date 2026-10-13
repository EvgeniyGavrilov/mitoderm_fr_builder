import { expect, it } from "vitest";
import { IntervalIndex } from "./IntervalIndex";
it("matches a linear search for overlapping, equal, negative and zero-length intervals", () => {
  const intervals = Array.from({ length: 300 }, (_,i) => ({ start: (i * 37) % 200 - 100, end: (i * 37) % 200 - 100 + i % 40, value: i }));
  const index = new IntervalIndex(intervals);
  for (let point = -110; point <= 150; point++) {
    expect(index.at(point).sort((a,b) => a-b)).toEqual(intervals.filter(item => item.start <= point && item.end >= point).map(item => item.value));
  }
  expect(new IntervalIndex([]).at(0)).toEqual([]);
});
