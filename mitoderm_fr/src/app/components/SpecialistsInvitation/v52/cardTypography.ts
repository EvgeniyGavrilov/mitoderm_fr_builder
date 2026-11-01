type TextRun = { text: string; rect: DOMRect };

/** Read browser line breaks and text rectangles; do not re-wrap text in canvas. */
export function getDOMTextRuns(element: HTMLElement): TextRun[] {
  const range = document.createRange();
  if (typeof range.getBoundingClientRect !== "function") return [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const runs: TextRun[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    let start = -1, end = 0, top = 0;
    const flush = () => {
      if (start < 0) return;
      range.setStart(node, start); range.setEnd(node, end);
      const content = text.slice(start, end).replace(/\s+/g, " ");
      if (content.trim()) runs.push({ text: content, rect: range.getBoundingClientRect() });
      start = -1;
    };
    for (let i = 0; i < text.length; i++) {
      range.setStart(node, i); range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (!rect.height || !rect.width) continue;
      if (start >= 0 && Math.abs(rect.top - top) > .5) flush();
      if (start < 0) { start = i; top = rect.top; }
      end = i + 1;
    }
    flush();
  }
  return runs;
}

/** Actual browser baseline relative to its text range, including the selected font metrics. */
export function measureDOMBaseline(style: CSSStyleDeclaration, text: string): number | null {
  const range = document.createRange();
  if (typeof range.getBoundingClientRect !== "function") return null;
  const probe = document.createElement("span");
  probe.style.cssText = "position:fixed;left:-10000px;top:0;visibility:hidden;display:inline-block;white-space:pre;margin:0;padding:0;border:0;";
  probe.style.fontFamily = style.fontFamily;
  probe.style.fontSize = style.fontSize;
  probe.style.fontWeight = style.fontWeight;
  probe.style.fontStyle = style.fontStyle;
  probe.style.fontStretch = style.fontStretch;
  probe.style.fontVariationSettings = style.fontVariationSettings;
  probe.style.fontFeatureSettings = style.fontFeatureSettings;
  probe.style.lineHeight = style.lineHeight;
  const node = document.createTextNode(text);
  const marker = document.createElement("span");
  marker.style.cssText = "display:inline-block;vertical-align:baseline;width:0;height:0;margin:0;padding:0;border:0;";
  probe.append(node, marker); document.body.append(probe);
  try {
    range.selectNodeContents(node);
    return marker.getBoundingClientRect().top - range.getBoundingClientRect().top;
  } finally { probe.remove(); }
}
