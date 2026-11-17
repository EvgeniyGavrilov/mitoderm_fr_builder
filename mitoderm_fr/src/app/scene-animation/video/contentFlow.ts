/** A continuous virtual document. Anchor intervals replace physical scroll distances. */
export function contentFlow(heights: number[], times: number[], time: number, windowHeight: number, tailScroll = 0) {
  return contentFlowAtOffset(heights, contentOffset(heights, times, time, windowHeight, tailScroll), windowHeight);
}
export function contentOffset(heights: number[], times: number[], time: number, windowHeight: number, tailScroll = 0, endTime?: number) {
  let offset = Math.max(0, tailScroll);
  for (let i = 0; i < times.length - 1; i++) {
    offset += Math.max(windowHeight, heights[i]) * Math.max(0, Math.min(1, (time - times[i]) / (times[i + 1] - times[i])));
  }
  if (endTime !== undefined && endTime > times.at(-1)!) {
    offset += Math.max(0, heights.at(-1)! - windowHeight) * Math.max(0, Math.min(1, (time - times.at(-1)!) / (endTime - times.at(-1)!)));
  }
  return offset;
}
export function contentFlowAtOffset(heights: number[], offset: number, windowHeight: number) {
  let start = 0;
  return heights.map(height => {
    const top = start - offset;
    start += Math.max(windowHeight, height);
    const scroll = Math.max(0, Math.min(Math.max(0, height - windowHeight), -top));
    return { scroll, top: top + scroll };
  });
}
