import { EditableText } from "@app/versioning/EditableText";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { hotspots, hotspotsMobile, type Hotspot } from "@data/hotspots";
import { products, type Product } from "@data/products";
import { useLang } from "@i18n/i18n";
import heroBase from "@imports/111.png";
import heroGlow from "@imports/112.png";
import heroBaseMobile from "@imports/hero-mobile-base.png";
import heroGlowMobile from "@imports/hero-mobile-glow.png";

/**
 * Two matched frames of the family shot: a landscape pair for wide viewports and
 * a portrait pair for phones, so the shot is never cropped down to a sliver.
 * The hotspot percentages differ between them, hence the paired maps.
 */
const FRAMES = {
  wide: { base: heroBase, glow: heroGlow, ratio: "1920 / 819", spots: hotspots },
  tall: { base: heroBaseMobile, glow: heroGlowMobile, ratio: "853 / 1844", spots: hotspotsMobile },
};

/** Spotlight radius in px; trimmed on narrow viewports. */
function spotlightRadius(width: number) {
  if (width < 640) return 150;
  if (width < 1024) return 200;
  return 260;
}

type Point = { x: number; y: number };

/**
 * Paints a soft radial gradient at the cursor into an offscreen canvas and uses
 * it as a CSS mask, so the rim-lit frame shows only inside the glowing circle.
 */
function useSpotlightMask(
  enabled: boolean,
  target: React.RefObject<HTMLDivElement | null>,
  /** Touch devices have no cursor, so the light parks somewhere sensible. */
  restAt: Point | null,
  /** Percentage point to glide the light to, e.g. a tapped marker. */
  focus: Point | null
) {
  const [mask, setMask] = useState<string | undefined>(undefined);
  const away = { x: -9999, y: -9999 };
  const mouse = useRef<Point>(away);
  const smooth = useRef<Point>(away);
  const raf = useRef<number | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const rest = useRef<Point | null>(restAt);
  rest.current = restAt;

  // `restAt` only arrives once the media queries resolve, which is after the
  // first paint — park the light then, unless a pointer already moved it.
  useEffect(() => {
    const el = target.current;
    if (!restAt || !el) return;
    if (mouse.current.x > -9000) return;
    const r = el.getBoundingClientRect();
    const p = { x: (restAt.x / 100) * r.width, y: (restAt.y / 100) * r.height };
    mouse.current = p;
    smooth.current = p;
  }, [restAt, target]);

  // A tapped marker pulls the light to it, in percentages of the image box.
  useEffect(() => {
    const el = target.current;
    if (!focus || !el) return;
    const r = el.getBoundingClientRect();
    mouse.current = { x: (focus.x / 100) * r.width, y: (focus.y / 100) * r.height };
  }, [focus, target]);

  useEffect(() => {
    if (!enabled) return;
    const el = target.current;
    if (!el) return;

    canvas.current = document.createElement("canvas");

    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    // Pointer events cover mouse, pen and touch with one code path, so a finger
    // drags the same spotlight a cursor does.
    const onMove = (e: PointerEvent) => {
      mouse.current = at(e);
    };
    const onLeave = (e: PointerEvent) => {
      // A finger lifting off should leave the light where it was; only a cursor
      // genuinely leaving the hero puts it away.
      if (e.pointerType !== "mouse") return;
      mouse.current = rest.current
        ? { x: (rest.current.x / 100) * el.getBoundingClientRect().width,
            y: (rest.current.y / 100) * el.getBoundingClientRect().height }
        : away;
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onMove);
    el.addEventListener("pointerleave", onLeave);

    // Park the light before the first interaction, so a touch device is not
    // looking at an unlit photograph.
    if (rest.current) {
      const r = el.getBoundingClientRect();
      const p = { x: (rest.current.x / 100) * r.width, y: (rest.current.y / 100) * r.height };
      mouse.current = p;
      smooth.current = p;
    }

    // The mask is stretched back to full size via `maskSize: 100% 100%`, so it
    // can be painted at a fraction of the resolution — `toDataURL` on a
    // full-width canvas every frame is far too slow.
    const SCALE = 4;

    const tick = () => {
      const r = el.getBoundingClientRect();
      const c = canvas.current!;
      const w = Math.max(1, Math.round(r.width / SCALE));
      const h = Math.max(1, Math.round(r.height / SCALE));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
        // Jump rather than ease across a resize.
        smooth.current = { ...mouse.current };
      }

      smooth.current.x += (mouse.current.x - smooth.current.x) * 0.1;
      smooth.current.y += (mouse.current.y - smooth.current.y) * 0.1;

      const ctx = c.getContext("2d");
      if (ctx && c.width > 0 && c.height > 0) {
        const R = spotlightRadius(r.width) / SCALE;
        const x = smooth.current.x / SCALE;
        const y = smooth.current.y / SCALE;
        ctx.clearRect(0, 0, c.width, c.height);
        const g = ctx.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.4, "rgba(255,255,255,1)");
        g.addColorStop(0.6, "rgba(255,255,255,0.75)");
        g.addColorStop(0.75, "rgba(255,255,255,0.4)");
        g.addColorStop(0.88, "rgba(255,255,255,0.12)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, R, 0, Math.PI * 2);
        ctx.fill();
        setMask(`url(${c.toDataURL()})`);
      }

      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);

    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
  }, [enabled, target]);

  return mask;
}

/** Tracks a media query, so the frame swaps on resize and on orientation change. */
function useMedia(query: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const apply = () => setOn(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [query]);
  return on;
}

/**
 * The family-shot hero.
 *
 * A soft spotlight reveals the rim-lit frame beneath the dark one. A cursor
 * drags it on pointer devices; a finger drags it on phones, where it also
 * parks over the centre of the shot and glides to any marker that is tapped.
 * Only `prefers-reduced-motion` falls back to showing the lit frame in full.
 * Phones get the portrait pair with its own hotspot map.
 *
 * Both layers use `object-fit: fill` inside a box locked to the photograph's
 * ratio: the landscape renders differ by a few pixels in size, and `cover`
 * mapped them slightly differently — which read as the two layers drifting out
 * of register under the spotlight.
 */
export function ProductSpotlight() {
  const { t, tr } = useLang();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [focus, setFocus] = useState<Point | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const tall = useMedia("(max-width: 767px)");
  const touch = useMedia("(hover: none)");
  const calm = useMedia("(prefers-reduced-motion: reduce)");
  const frame = tall ? FRAMES.tall : FRAMES.wide;

  // Only reduced motion opts out; touch devices drag the light with a finger.
  const interactive = !calm;
  // Where the light waits on a touch device: over the tallest bottle, centre-top.
  const restAt = useMemo<Point | null>(
    () => (touch ? { x: 50, y: tall ? 34 : 45 } : null),
    [touch, tall]
  );

  const mask = useSpotlightMask(interactive, boxRef, restAt, focus);

  // The two maps use different coordinates, so drop the chip when they swap.
  useEffect(() => {
    setActiveId(null);
    setFocus(null);
  }, [tall]);

  const spots: Hotspot[] = frame.spots;
  // The staged Biospicule cartons have no entry in the hotspot map, so the
  // product is resolved from the id and the map only anchors the desktop chip.
  const active = spots.find((h) => h.productId === activeId) ?? null;
  const activeProduct = products.find((p) => p.id === activeId) ?? null;
  const lit = !interactive;

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Image box: locked to the photo's ratio, so the hotspot percentages
          below are measured against the photograph, not the viewport. */}
      <div
        ref={boxRef}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ aspectRatio: frame.ratio, minHeight: "100%", minWidth: "100%" }}
      >
        <img
          src={frame.base}
          alt={t("hero.imagealt")}
          className="absolute inset-0 h-full w-full"
          style={{ objectFit: "fill" }}
        />

        {/* Rim-lit frame, revealed through the spotlight that trails the cursor */}
        <img
          src={frame.glow}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={
            lit
              ? { objectFit: "fill", opacity: 1 }
              : {
                  objectFit: "fill",
                  maskImage: mask,
                  WebkitMaskImage: mask,
                  maskSize: "100% 100%",
                  WebkitMaskSize: "100% 100%",
                  maskRepeat: "no-repeat",
                  opacity: mask ? 1 : 0,
                }
          }
        />

        {/* Hover / focus regions (pointer devices) */}
        <div className="absolute inset-0 hidden md:block" onMouseLeave={() => setActiveId(null)}>
          {spots.map((h) => {
            const product = products.find((p) => p.id === h.productId);
            if (!product) return null;
            return (
              <Link
                key={h.productId}
                to={`/product/${h.productId}`}
                aria-label={`${product.name} — ${tr(product.tagline)}`}
                onMouseEnter={() => setActiveId(h.productId)}
                onFocus={() => setActiveId(h.productId)}
                onBlur={() => setActiveId(null)}
                className="absolute outline-none"
                style={{ clipPath: `polygon(${h.points})`, inset: 0 }}
              />
            );
          })}
        </div>

        {/* Tap regions (touch devices). Deliberately unmarked: the product is
            found by touching it, exactly as the cursor finds it on desktop. */}
        <div className="absolute inset-0 md:hidden">
          {spots.map((h) => {
            const product = products.find((p) => p.id === h.productId);
            if (!product) return null;
            const on = activeId === h.productId;
            return (
              <button
                key={h.productId}
                type="button"
                aria-label={product.name}
                onClick={() => {
                  setActiveId(on ? null : h.productId);
                  // Slide the spotlight onto the tapped product.
                  setFocus({ x: h.label.x, y: h.label.y });
                }}
                className="absolute outline-none"
                style={{ clipPath: `polygon(${h.points})`, inset: 0 }}
              />
            );
          })}
        </div>

        {/* The portrait render carries two items that do not exist — a "V-Tech
            Care" pouch and a warped "V-Tech Gel" sachet in the lower right.
            The corner is cleared and the Biospicule cartons are staged there
            instead, lit by the same spotlight as the rest of the shot. */}
        <BiospiculeShelf
          frame={tall ? "tall" : "wide"}
          mask={mask}
          lit={lit}
          active={activeId}
          onPick={setActiveId}
          onFocus={setFocus}
        />
      </div>

      {/* Naming chip. On phones it docks above the scroll cue instead of floating
          at the marker, where the image edge would clip it. */}
      {activeProduct && (
        <>
          {active && (
            <div
              className="pointer-events-none absolute z-20 hidden -translate-x-1/2 -translate-y-full pb-4 md:block"
              style={{ left: `${active.label.x}%`, top: `${active.label.y}%` }}
            >
              <NamingChip product={activeProduct} />
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-6 bottom-20 z-20 flex justify-center md:hidden">
            <NamingChip product={activeProduct} />
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Where each Biospicule carton stands in the lower-right corner of the portrait
 * frame. All values are percentages of the image box: `cx` is the centre, `base`
 * the line the carton stands on, `h` its height. Widths come from the artwork's
 * own aspect ratio, so the cartons are never stretched.
 */
type ShelfItem = { id: string; cx: number; base: number; h: number; w: number };

/**
 * The portrait frame stages them in the lower-right corner, where the render
 * carried two products that do not exist; the landscape frame stands them in
 * the empty foreground, centre, in front of the Exosignal box.
 */
const shelves: Record<"tall" | "wide", ShelfItem[]> = {
  tall: [
    { id: "biospicule-serum-renew", cx: 66.3, base: 80.4, h: 10.4, w: 11.6 },
    { id: "biospicule-serum-defense", cx: 74.6, base: 80.9, h: 10.4, w: 11.4 },
    { id: "spicule-serum-micro-boost", cx: 82.7, base: 80.4, h: 10.2, w: 10.9 },
    { id: "derma-recovery-cream", cx: 91.8, base: 80.9, h: 8.6, w: 13.6 },
  ],
  wide: [
    { id: "biospicule-serum-renew", cx: 42.9, base: 92.0, h: 17.0, w: 3.75 },
    { id: "biospicule-serum-defense", cx: 45.9, base: 92.5, h: 17.0, w: 3.7 },
    { id: "spicule-serum-micro-boost", cx: 48.8, base: 92.0, h: 16.7, w: 3.55 },
    { id: "derma-recovery-cream", cx: 52.0, base: 92.5, h: 14.0, w: 4.35 },
  ],
};

/**
 * The Biospicule cartons composited into the hero's empty corner. Rendered
 * twice — an unlit copy that always shows, and a lit copy behind the same
 * spotlight mask as the photograph — so they pick up the light with everything
 * else instead of sitting on top of the scene.
 */
function BiospiculeShelf({
  frame,
  mask,
  lit,
  active,
  onPick,
  onFocus,
}: {
  frame: "tall" | "wide";
  mask: string | undefined;
  lit: boolean;
  active: string | null;
  onPick: (id: string | null) => void;
  onFocus: (p: Point) => void;
}) {
  const items = shelves[frame]
    .map((s) => ({ ...s, product: products.find((p) => p.id === s.id) }))
    .filter((s): s is typeof s & { product: Product } => Boolean(s.product));

  const place = (s: (typeof items)[number]) => ({
    left: `${s.cx}%`,
    bottom: `${100 - s.base}%`,
    height: `${s.h}%`,
    width: "auto",
    transform: "translateX(-50%)",
  });

  return (
    <>
      {/* Clear the erroneous pouches behind the portrait shelf: the backdrop
          there is the studio's black wall, so blurring it down reads as depth.
          The landscape frame is clean and needs none of this. */}
      {frame === "tall" && (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute"
        style={{
          left: "59%",
          right: "-3%",
          top: "55%",
          bottom: "-3%",
          backdropFilter: "blur(26px) brightness(0.16) saturate(0.25)",
          WebkitBackdropFilter: "blur(26px) brightness(0.16) saturate(0.25)",
          maskImage: "radial-gradient(125% 115% at 80% 45%, #000 55%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(125% 115% at 80% 45%, #000 55%, transparent 100%)",
        }}
      />
      )}

      {/* Unlit cartons, plus their reflection in the polished floor */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {items.map((s) => (
          <img
            key={`r-${s.id}`}
            src={s.product.image}
            alt=""
            className="absolute"
            style={{
              ...place(s),
              bottom: `${100 - s.base - s.h * 0.5}%`,
              height: `${s.h * 0.5}%`,
              transform: "translateX(-50%) scaleY(-1)",
              opacity: 0.22,
              filter: "brightness(0.7) blur(1px)",
              maskImage: "linear-gradient(to top, transparent 5%, #000 100%)",
              WebkitMaskImage: "linear-gradient(to top, transparent 5%, #000 100%)",
            }}
          />
        ))}
        {items.map((s) => (
          <img
            key={`b-${s.id}`}
            src={s.product.image}
            alt=""
            className="absolute"
            style={{ ...place(s), filter: "brightness(0.62) saturate(0.9) contrast(1.02)" }}
          />
        ))}
      </div>

      {/* Lit cartons, revealed through the spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={
          lit
            ? undefined
            : {
                maskImage: mask,
                WebkitMaskImage: mask,
                maskSize: "100% 100%",
                WebkitMaskSize: "100% 100%",
                maskRepeat: "no-repeat",
                opacity: mask ? 1 : 0,
              }
        }
      >
        {items.map((s) => (
          <img
            key={`l-${s.id}`}
            src={s.product.image}
            alt=""
            className="absolute"
            style={{
              ...place(s),
              filter: "brightness(1.04) drop-shadow(0 0 18px var(--mito-glow-soft))",
            }}
          />
        ))}
      </div>

      {/* Tap regions, one per carton */}
      <div className="absolute inset-0">
        {items.map((s) => (
          <button
            key={`t-${s.id}`}
            data-scene-item={`product:${s.id}`}
            data-scene-label={s.product.name}
            type="button"
            aria-label={s.product.name}
            onClick={() => {
              onPick(active === s.id ? null : s.id);
              onFocus({ x: s.cx, y: s.base - s.h / 2 });
            }}
            className="absolute outline-none"
            style={{ ...place(s), width: `${s.w}%` }}
          />
        ))}
      </div>
    </>
  );
}

function NamingChip({ product }: { product: Product }) {
  const { t, tr } = useLang();
  return (
    <Link
      to={`/product/${product.id}`}
      className="focus-ring pointer-events-auto block rounded-2xl px-5 py-3 text-center backdrop-blur-md"
      style={{
        backgroundColor: "var(--mito-panel)",
        border: "1px solid var(--mito-hairline)",
        boxShadow: "0 0 30px var(--mito-glow-soft)",
      }}
    >
      <EditableText as="div"
        className="text-[1rem]"
        style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)" }}
      >
        {product.name}
      </EditableText>
      <EditableText as="div" translationKey={product.tagline.translationKey}
        className="mt-0.5 text-[0.76rem]"
        style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-body)" }}
      />
      <EditableText as="div"  className="mt-2 text-[0.66rem] uppercase tracking-[0.2em]" style={{ color: "var(--mito-text-muted)" }} translationKey="showcase.learnmore" suffix={<> →
      </>} />
    </Link>
  );
}
