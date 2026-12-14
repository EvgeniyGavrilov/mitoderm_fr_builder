/** Pinned sections: the whole inner scroll range belongs to one anchor interval. */
export function switchContentTarget(heights: number[], times: number[], time: number, height: number, tailScroll = 0, endTime?: number) {
  let active = 0;
  while (active + 1 < times.length && time >= times[active + 1]) active++;
  const end = times[active + 1] ?? endTime;
  const range = Math.max(0, heights[active] - height);
  const offset = end === undefined ? Math.max(0, tailScroll)
    : (end > times[active] ? Math.max(0, Math.min(1, (time - times[active]) / (end - times[active]))) * range : 0) + (active === heights.length - 1 ? Math.max(0, tailScroll) : 0);
  return { active, offset };
}

export function switchContentAtOffset(heights: number[], active: number, offset: number, height: number) {
  return heights.map((contentHeight, index) => {
    const range = Math.max(0, contentHeight - height);
    if (index !== active) return { scroll: index < active ? range : 0, top: index < active ? -height : height };
    const scroll = Math.min(range, Math.max(0, offset));
    // Only the terminal section exits with ordinary page scroll towards the footer.
    return { scroll, top: index === heights.length - 1 ? Math.min(0, scroll - offset) : 0 };
  });
}
