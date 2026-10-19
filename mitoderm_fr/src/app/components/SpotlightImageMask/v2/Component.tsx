import { useEffect, useRef, useState } from "react";
import mobileBase from "@imports/hero-mobile-base.png";
import mobileGlow from "@imports/hero-mobile-glow.png";
import "./Component.css";

export interface SpotlightImageMaskProps {
  imgBottomSrc: string;
  imgTopSrc: string;
  radius?: number;
  followDelay?: number;
  className?: string;
  /** Matched portrait pair; defaults to the ProductSpotlight mobile artwork. */
  mobileSources?: { imgBottomSrc: string; imgTopSrc: string };
}

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

export function Component({ imgBottomSrc, imgTopSrc, radius = 120, followDelay = 140, className = "", mobileSources }: SpotlightImageMaskProps) {
  const narrow = useMedia("(max-width: 767px)");
  const calm = useMedia("(prefers-reduced-motion: reduce)");
  const top = narrow ? (mobileSources?.imgTopSrc ?? mobileBase) : imgTopSrc;
  const bottom = narrow ? (mobileSources?.imgBottomSrc ?? mobileGlow) : imgBottomSrc;
  return <MaskCanvas key={JSON.stringify([top, bottom, calm])} top={top} bottom={bottom} radius={radius} followDelay={followDelay} className={className} calm={calm} />;
}
export { Component as SpotlightImageMask };

type Point = { x: number; y: number };
function MaskCanvas({ top, bottom, radius, followDelay, className, calm }: {
  top: string; bottom: string; radius: number; followDelay: number; className: string; calm: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  useEffect(() => {
    const container = host.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d");
    const buffer = document.createElement("canvas");
    const mask = buffer.getContext("2d");
    if (!ctx || !mask) { setStatus("fallback"); return; }
    let disposed = false, ready = false, frame = 0, previous = 0;
    let width = 1, height = 1, dpr = 1;
    let target: Point | null = null, position: Point | null = null;
    const coarse = window.matchMedia("(hover: none)");
    const base = new Image(), glow = new Image();
    let loaded = 0;
    const draw = (time: number) => {
      frame = 0;
      if (!ready || disposed) return;
      const dt = previous ? Math.max(0, time - previous) : 0;
      previous = time;
      ctx.clearRect(0, 0, width, height);
      // Both frames use the SAME rectangle to keep the light registered even
      // when the two source PNGs differ slightly in intrinsic dimensions.
      const ratio = base.naturalWidth / base.naturalHeight;
      const w = Math.max(width, height * ratio), h = w / ratio;
      const x = (width - w) / 2, y = (height - h) / 2;
      ctx.drawImage(base, x, y, w, h);
      if (calm) { ctx.drawImage(glow, x, y, w, h); return; }
      if (target) {
        if (!position) position = { ...target };
        const alpha = followDelay > 0 ? 1 - Math.exp(-dt / followDelay) : 1;
        position.x += (target.x - position.x) * alpha;
        position.y += (target.y - position.y) * alpha;
      }
      mask.globalCompositeOperation = "source-over";
      mask.clearRect(0, 0, width, height);
      mask.drawImage(glow, x, y, w, h);
      mask.globalCompositeOperation = "destination-in";
      const r = Math.max(1, Math.min(radius, width * .4));
      const px = position?.x ?? -r * 2, py = position?.y ?? -r * 2;
      const gradient = mask.createRadialGradient(px, py, 0, px, py, r);
      gradient.addColorStop(0, "#000"); gradient.addColorStop(.65, "#000"); gradient.addColorStop(1, "transparent");
      mask.fillStyle = gradient;
      // Fill the entire buffer so destination-in also clears outside the disc.
      mask.fillRect(0, 0, width, height);
      ctx.drawImage(buffer, 0, 0, width, height);
      if (target && position && (Math.abs(target.x-position.x) > .1 || Math.abs(target.y-position.y) > .1)) schedule();
    };
    const schedule = () => { if (!frame && ready && !disposed) frame = requestAnimationFrame(draw); };
    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, rect.width); height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = buffer.width = Math.round(width * dpr);
      canvas.height = buffer.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mask.setTransform(dpr, 0, 0, dpr, 0, 0);
      target = coarse.matches ? { x: width * .5, y: height * .34 } : null;
      position = target ? { ...target } : null;
      previous = 0;
      schedule();
    };
    const load = () => { if (++loaded === 2 && !disposed) { ready = true; setStatus("ready"); resize(); } };
    const error = () => { if (!disposed) { ready = false; cancelAnimationFrame(frame); frame = 0; setStatus("fallback"); } };
    base.onload = glow.onload = load; base.onerror = glow.onerror = error;
    base.src = top; glow.src = bottom;
    const observer = new ResizeObserver(resize); observer.observe(container);
    const move = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      target = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      schedule();
    };
    const leave = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      target = position = null; schedule();
    };
    container.addEventListener("pointermove", move); container.addEventListener("pointerdown", move); container.addEventListener("pointerleave", leave);
    window.addEventListener("resize", resize);
    return () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect();
      container.removeEventListener("pointermove", move); container.removeEventListener("pointerdown", move); container.removeEventListener("pointerleave", leave);
      window.removeEventListener("resize", resize);
      base.onload = glow.onload = base.onerror = glow.onerror = null;
    };
  }, [top, bottom, radius, followDelay, calm]);
  return (
    <div ref={host} className={`SpotlightImageMask-v2 relative w-full overflow-hidden ${className}`} data-state={status}>
      <img src={calm ? bottom : top} alt="" aria-hidden="true" className="SpotlightImageMask-v2__fallback" />
      <canvas ref={canvasRef} aria-hidden="true" className="SpotlightImageMask-v2__canvas" style={{ opacity: status === "ready" ? 1 : 0 }} />
    </div>
  );
}
