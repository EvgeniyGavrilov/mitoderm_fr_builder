/** A continuous virtual document. Anchor intervals replace physical scroll distances. */
export function contentFlow(heights: number[], times: number[], time: number, windowHeight: number, tailScroll = 0) {
  const starts: number[] = [];
  let total = 0;
  heights.forEach(height => { starts.push(total); total += Math.max(windowHeight, height); });
  // The final anchor ends the video, not the document's remaining text.
  let offset = Math.max(0, tailScroll);
  for (let i = 0; i < times.length - 1; i++) {
    offset += Math.max(windowHeight, heights[i]) * Math.max(0, Math.min(1, (time - times[i]) / (times[i + 1] - times[i])));
  }
  return heights.map((height, i) => {
    const top = starts[i] - offset;
    const scroll = Math.max(0, Math.min(Math.max(0, height - windowHeight), -top));
    return { scroll, top: top + scroll };
  });
}
