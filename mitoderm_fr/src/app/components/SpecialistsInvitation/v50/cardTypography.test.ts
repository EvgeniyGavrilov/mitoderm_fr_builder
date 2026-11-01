import { afterEach, expect, it, vi } from "vitest";
import { getDOMTextRuns, measureDOMBaseline } from "./cardTypography";
const originalRangeRect = Object.getOwnPropertyDescriptor(Range.prototype, "getBoundingClientRect");
afterEach(() => {
  vi.restoreAllMocks(); document.body.innerHTML = "";
  if (originalRangeRect) Object.defineProperty(Range.prototype, "getBoundingClientRect", originalRangeRect);
  else Reflect.deleteProperty(Range.prototype, "getBoundingClientRect");
});
const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} });
it("uses actual DOM line breaks and rectangles instead of canvas word measurements", () => {
  const element = document.createElement("h2"); element.textContent = "abcd"; document.body.append(element);
  Object.defineProperty(Range.prototype, "getBoundingClientRect", { configurable: true, value: function(this: Range) {
    const line = this.startOffset < 2 ? 0 : 1;
    return rect((this.startOffset % 2) * 10, 40 + line * 24, (this.endOffset - this.startOffset) * 10, 20);
  }});
  const runs = getDOMTextRuns(element);
  expect(runs.map(run => run.text)).toEqual(["ab", "cd"]);
  expect(runs.map(run => run.rect.top)).toEqual([40, 64]);
});
it("measures the alphabetic baseline in browser layout and removes the probe", () => {
  const element = document.createElement("h2"); element.style.fontSize = "32px"; document.body.append(element);
  Object.defineProperty(Range.prototype, "getBoundingClientRect", { configurable: true, value: () => rect(0, 10, 50, 30) });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function(this: HTMLElement) {
    return this.style.verticalAlign === "baseline" ? rect(0, 34, 0, 0) : rect(0, 0, 50, 48);
  });
  const count = document.body.children.length;
  expect(measureDOMBaseline(getComputedStyle(element), "Letters")).toBe(24);
  expect(document.body.children.length).toBe(count);
});
