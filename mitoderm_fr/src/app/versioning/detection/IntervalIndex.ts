export type Interval<T> = { start: number; end: number; value: T };
type Branch<T> = { interval: Interval<T>; maxEnd: number; left: Branch<T> | null; right: Branch<T> | null };

/** Сбалансированное дерево интервалов; maxEnd позволяет пропускать целые поддеревья. */
export class IntervalIndex<T> {
  private root: Branch<T> | null;
  constructor(intervals: Interval<T>[]) {
    const sorted = [...intervals].sort((a,b) => a.start - b.start);
    const build = (from: number, to: number): Branch<T> | null => {
      if (from >= to) return null;
      const middle = (from + to) >>> 1;
      const left = build(from,middle), right = build(middle + 1,to);
      const interval = sorted[middle];
      return { interval, left, right, maxEnd: Math.max(interval.end, left?.maxEnd ?? -Infinity, right?.maxEnd ?? -Infinity) };
    };
    this.root = build(0,sorted.length);
  }
  at(point: number): T[] {
    const values: T[] = [];
    const visit = (branch: Branch<T> | null) => {
      if (!branch || branch.maxEnd < point) return;
      visit(branch.left);
      if (branch.interval.start > point) return;
      if (point <= branch.interval.end) values.push(branch.interval.value);
      visit(branch.right);
    };
    visit(this.root);
    return values;
  }
}
