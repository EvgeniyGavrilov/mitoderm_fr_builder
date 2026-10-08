import { dataText, type KeyedLocalized } from "@i18n/dataTranslations";
import { EditableInput } from "@app/versioning/EditableInput";
import { EditableText } from "@app/versioning/EditableText";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MoveHorizontal } from "lucide-react";
import { ImageWithFallback } from "@components/ImageWithFallback";
import { useLang } from "@i18n/i18n";


type Case = {
  id: string;
  before: string;
  after: string;
  treatment: KeyedLocalized;
  note: KeyedLocalized;
};

const cases: Case[] = [
  {
    id: "vtech-face",
    before:
      "https://images.unsplash.com/photo-1581182815808-b6eb627a8798?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    after:
      "https://images.unsplash.com/photo-1675773051474-55c4b7d2cf53?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    treatment: dataText("data.beforeAfter.cases.vtech-face.treatment"),
    note: dataText("data.beforeAfter.cases.vtech-face.note"),
  },
  {
    id: "exonad-peeling",
    before:
      "https://images.unsplash.com/photo-1752245818739-890854ca3b81?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    after:
      "https://images.unsplash.com/photo-1534143826428-81fc61582afd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    treatment: dataText("data.beforeAfter.cases.exonad-peeling.treatment"),
    note: dataText("data.beforeAfter.cases.exonad-peeling.note"),
  },
  {
    id: "exosignal-hair",
    before:
      "https://images.unsplash.com/photo-1547729047-a1f1532c9a38?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    after:
      "https://images.unsplash.com/photo-1598207950594-0fd066748f22?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    treatment: dataText("data.beforeAfter.cases.exosignal-hair.treatment"),
    note: dataText("data.beforeAfter.cases.exosignal-hair.note"),
  },
];

/**
 * One merged results block: a draggable before/after reveal that also pages
 * through several cases. The divider is dragged with the pointer, the arrow keys
 * or the range input underneath, so it works with a mouse, touch and keyboard.
 */
export function BeforeAfter() {
  const { t, tr, dir } = useLang();
  const [index, setIndex] = useState(0);
  const [split, setSplit] = useState(50);
  const stage = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const current = cases[index];

  const moveTo = useCallback(
    (clientX: number) => {
      const el = stage.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const raw = ((clientX - r.left) / r.width) * 100;
      // In RTL the visual "before" side is mirrored, so mirror the value too.
      setSplit(Math.min(100, Math.max(0, dir === "rtl" ? 100 - raw : raw)));
    },
    [dir]
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (dragging.current) moveTo(e.clientX);
    };
    const onUp = () => {
      dragging.current = false;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [moveTo]);

  const go = (step: number) => {
    setIndex((i) => (i + step + cases.length) % cases.length);
    setSplit(50);
  };

  return (
    <div
      className="overflow-hidden rounded-3xl"
      style={{ border: "1px solid var(--mito-hairline)", backgroundColor: "var(--mito-panel)" }}
    >
      {/* Reveal stage */}
      <div
        ref={stage}
        onPointerDown={(e) => {
          dragging.current = true;
          moveTo(e.clientX);
        }}
        className="relative h-[300px] cursor-ew-resize select-none touch-none sm:h-[420px] lg:h-[520px]"
      >
        {/* After — the full frame underneath */}
        <ImageWithFallback
          src={current.after}
          alt={`${tr(current.treatment)} — ${t("trust.after")}`}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
        />

        {/* Before — clipped to the divider */}
        <div
          className="absolute inset-0"
          style={{
            clipPath:
              dir === "rtl" ? `inset(0 0 0 ${100 - split}%)` : `inset(0 ${100 - split}% 0 0)`,
          }}
        >
          <ImageWithFallback
            src={current.before}
            alt={`${tr(current.treatment)} — ${t("trust.before")}`}
            loading="lazy"
            className="h-full w-full object-cover"
            style={{ filter: "grayscale(1) brightness(0.92)" }}
          />
        </div>

        {/* Divider + handle */}
        <div
          className="pointer-events-none absolute inset-y-0 w-px"
          style={{
            ...(dir === "rtl" ? { right: `${split}%` } : { left: `${split}%` }),
            backgroundColor: "var(--mito-gold)",
            boxShadow: "0 0 24px var(--mito-glow)",
          }}
        >
          <span
            className="absolute top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
            style={{
              left: 0,
              backgroundColor: "var(--mito-gold)",
              color: "var(--mito-on-gold)",
            }}
          >
            <MoveHorizontal size={17} />
          </span>
        </div>

        {/* Side labels */}
        <EditableText as="span" translationKey="trust.before"
          className="pointer-events-none absolute bottom-4 start-4 rounded-full px-3 py-1 text-[0.62rem] uppercase tracking-[0.18em]"
          style={{
            backgroundColor: "var(--mito-scrim)",
            color: "var(--mito-gold-soft)",
            fontFamily: "var(--font-body)",
            backdropFilter: "blur(6px)",
          }}
        />
        <EditableText as="span" translationKey="trust.after"
          className="pointer-events-none absolute bottom-4 end-4 rounded-full px-3 py-1 text-[0.62rem] uppercase tracking-[0.18em]"
          style={{
            backgroundColor: "var(--mito-scrim)",
            color: "var(--mito-gold-soft)",
            fontFamily: "var(--font-body)",
            backdropFilter: "blur(6px)",
          }}
        />
      </div>

      {/* Keyboard / assistive control for the divider */}
      <EditableText as="label" translationKey="trust.drag" className="sr-only" htmlFor="ba-split" />
      <EditableInput
        id="ba-split"
        type="range"
        min={0}
        max={100}
        value={split}
        onChange={(e) => setSplit(Number(e.target.value))}
        className="focus-ring h-1 w-full appearance-none"
        style={{ accentColor: "var(--mito-gold)", backgroundColor: "var(--mito-hairline)" }}
      />

      {/* Case bar, part of the same block */}
      <div
        className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between lg:px-8"
        style={{ borderTop: "1px solid var(--mito-hairline)" }}
      >
        <div className="text-start">
          <EditableText as="div" translationKey={current.treatment.translationKey}  className="text-[1.02rem]" style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)" }}/>
          <EditableText as="div" translationKey={current.note.translationKey}
            className="mt-1 text-[0.76rem] uppercase tracking-[0.18em]"
            style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-body)" }}
          />
        </div>

        <div className="flex items-center gap-4">
          <EditableText as="span" translationKey="trust.drag"
            className="hidden text-[0.66rem] uppercase tracking-[0.2em] sm:inline"
            style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)" }}
          />

          <div className="flex items-center gap-2">
            {cases.map((c, i) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setIndex(i);
                  setSplit(50);
                }}
                aria-label={tr(c.treatment)}
                aria-current={i === index}
                className="focus-ring h-1.5 rounded-full transition-all"
                style={{
                  width: i === index ? 26 : 10,
                  backgroundColor: i === index ? "var(--mito-gold)" : "var(--mito-hairline-cream)",
                }}
              />
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t("trust.prev")}
              className="focus-ring flex h-10 w-10 items-center justify-center rounded-full transition-colors"
              style={{ border: "1px solid var(--mito-hairline)", color: "var(--mito-gold-soft)" }}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t("trust.next")}
              className="focus-ring flex h-10 w-10 items-center justify-center rounded-full transition-colors"
              style={{ border: "1px solid var(--mito-hairline)", color: "var(--mito-gold-soft)" }}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
