import { CanvasTexture, SRGBColorSpace } from "three";

/** Raster preview of the real localized DOM form; the DOM remains the editable source. */
export function createCardFace(form: HTMLElement) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  let disposed = false;
  function refresh() {
    if (disposed) return;
    const bounds = form.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ctx = context!;
    const scale = Math.min(2, 2048 / Math.max(bounds.width, bounds.height));
    canvas.width = Math.ceil(bounds.width * scale);
    canvas.height = Math.ceil(bounds.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const style = getComputedStyle(form);
    ctx.fillStyle = style.backgroundColor;
    ctx.fillRect(0, 0, bounds.width, bounds.height);
    ctx.strokeStyle = style.borderTopColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, bounds.width - 1, bounds.height - 1);
    // Paint only semantic text elements, so editor controls never enter the texture.
    form.querySelectorAll<HTMLElement>(".mito-invitation-v49__brand, h2, label > span, .mito-invitation-v49__note").forEach((element) => {
      const textStyle = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const fontSize = parseFloat(textStyle.fontSize) || 16;
      const lineHeight = parseFloat(textStyle.lineHeight) || fontSize * 1.2;
      ctx.font = `${textStyle.fontStyle} ${textStyle.fontWeight} ${fontSize}px ${textStyle.fontFamily}`;
      ctx.direction = textStyle.direction === "rtl" ? "rtl" : "ltr";
      ctx.textBaseline = "middle";
      ctx.textAlign = textStyle.textAlign === "center" ? "center" : ctx.direction === "rtl" ? "right" : "left";
      ctx.fillStyle = textStyle.color;
      if (element.classList.contains("mito-invitation-v49__brand")) {
        const gradient = ctx.createLinearGradient(rect.left - bounds.left, rect.top - bounds.top, rect.right - bounds.left, rect.bottom - bounds.top);
        const stops = [...textStyle.backgroundImage.matchAll(/(#[\da-f]+|rgba?\([^)]+\))\s+(\d+(?:\.\d+)?)%/gi)];
        for (const stop of stops) gradient.addColorStop(Number(stop[2]) / 100, stop[1]);
        if (stops.length) ctx.fillStyle = gradient;
        ctx.letterSpacing = textStyle.letterSpacing;
      } else ctx.letterSpacing = "0px";
      const x = rect.left - bounds.left + (ctx.textAlign === "center" ? rect.width / 2 : ctx.textAlign === "right" ? rect.width : 0);
      const words = (element.textContent ?? "").trim().split(/\s+/);
      const lines: string[] = [];
      let line = "";
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > rect.width) { lines.push(line); line = word; }
        else line = next;
      }
      if (line) lines.push(line);
      lines.forEach((text, i) => ctx.fillText(text, x, rect.top - bounds.top + lineHeight * (i + 0.5), rect.width));
    });
    form.querySelectorAll<HTMLInputElement>("input").forEach((input) => {
      const rect = input.getBoundingClientRect();
      ctx.strokeStyle = getComputedStyle(input).borderBottomColor;
      ctx.beginPath(); ctx.moveTo(rect.left - bounds.left, rect.bottom - bounds.top - 0.5);
      ctx.lineTo(rect.right - bounds.left, rect.bottom - bounds.top - 0.5); ctx.stroke();
    });
    texture.needsUpdate = true;
  }
  const observer = new MutationObserver(refresh);
  observer.observe(form, { subtree: true, childList: true, characterData: true });
  refresh();
  document.fonts?.ready.then(() => { if (!disposed) refresh(); });
  return { texture, refresh, dispose() { disposed = true; observer.disconnect(); texture.dispose(); } };
}
