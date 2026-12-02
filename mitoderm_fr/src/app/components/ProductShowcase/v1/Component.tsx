import { EditableText } from "@app/versioning/EditableText";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router";
import { Sparkles } from "lucide-react";
import type { LineId, Product, ProductLine } from "@data/products";
import { productLines } from "@data/products";
import { useLang } from "@i18n/i18n";
import { HyphenText } from "@components/HyphenText";

/**
 * Product name in the two-tone treatment used on the printed line posters:
 * a bold gold prefix followed by the lighter remainder. `accent` overrides the
 * prefix colour where the poster uses a different one (Exocell Mask is teal).
 */
function ProductName({ product }: { product: Product }) {
  const prefix = product.namePrefix ?? "";
  const rest = product.name.startsWith(prefix) ? product.name.slice(prefix.length) : product.name;

  return (
    <EditableText as="h3"
      className="text-[clamp(1.4rem,2vw,1.85rem)] uppercase leading-[1.1] tracking-[0.08em]"
      style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)", fontWeight: 400 }}
    >
      {prefix && (
        <span style={{ color: product.accent ?? "var(--mito-gold)", fontWeight: 600 }}>
          <HyphenText>{prefix}</HyphenText>
        </span>
      )}
      <HyphenText>{rest}</HyphenText></EditableText>
  );
}

/**
 * One product column, in the poster order:
 * name → gold underline rule → tagline → plain highlight lines → pack shot.
 * `compact` trims the copy so the mobile snap slides stay equal height.
 */
function ProductPanel({
  product,
  index,
  compact = false,
}: {
  product: Product;
  index: number;
  compact?: boolean;
}) {
  const { tr } = useLang();

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, delay: (index % 3) * 0.08 }}
      className="h-full"
    >
      <Link to={`/product/${product.id}`} data-scene-item={`product:${product.id}`} data-scene-label={product.name} className="focus-ring group flex h-full flex-col text-start">
        <ProductName product={product} />

        {/* Short gold rule, exactly as on the posters */}
        <span
          className="mt-4 block h-px w-12"
          style={{ backgroundColor: product.accent ?? "var(--mito-gold)" }}
        />

        <EditableText as="p" translationKey={product.tagline.translationKey}
          className="mt-4 text-[0.95rem]"
          style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-display)", fontStyle: "italic" }}
        />

        {/* Highlights as plain stacked lines — the posters carry no bullets */}
        <div className="mt-5 flex flex-col gap-2">
          {product.highlights.slice(0, compact ? 2 : 3).map((h) => (
            <EditableText as="span" translationKey={h.translationKey}
              key={h.en}
              className="text-[0.88rem] leading-snug"
              style={{ color: "var(--mito-text-body)", fontFamily: "var(--font-body)", fontWeight: 300 }}
            />
          ))}
        </div>

        {/* Strength / edition pills */}
        {product.variants && product.variants.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <EditableText as="span"
                key={v.label}
                className="rounded-full px-3 py-1 text-[0.68rem] uppercase tracking-[0.16em]"
                style={{
                  backgroundColor: "var(--mito-gold-wash)",
                  color: "var(--mito-gold-soft)",
                  fontFamily: "var(--font-body)",
                }}
              >
                {v.label}
              </EditableText>
            ))}
          </div>
        )}

        {/* Pack shot last and large, as in the posters */}
        <div
          className={`relative mt-auto flex items-end justify-center overflow-hidden pt-10 ${
            compact ? "h-56" : "h-64 sm:h-80"
          }`}
        >
          <div
            className="pointer-events-none absolute inset-0 m-auto h-[55%] w-[70%] rounded-full blur-[70px]"
            style={{ background: "var(--mito-halo)" }}
          />
          {product.image ? (
            <img
              src={product.image}
              alt={`${product.name} — ${tr(product.subtitle)}`}
              loading="lazy"
              decoding="async"
              className="relative z-10 h-full w-full object-contain drop-shadow-2xl transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <EditableText as="span" translationKey="catalog.comingsoon"
              className="relative z-10 mb-10 text-[0.7rem] uppercase tracking-[0.28em]"
              style={{ color: "var(--mito-gold-faint)", fontFamily: "var(--font-body)" }}
            />
          )}
        </div>

        <span
          className="mt-5 inline-flex items-center gap-2 text-[0.72rem] uppercase tracking-[0.22em] transition-opacity group-hover:opacity-70"
          style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-body)" }}
        >
          <EditableText translationKey="showcase.learnmore" /> <EditableText as="span"  className="transition-transform group-hover:translate-x-1">→</EditableText></span>
      </Link>
    </motion.div>
  );
}

/**
 * The treatment journey the two-product posters run down the middle:
 * a thin gold rule with stops in small caps and a downward arrow at the end.
 */
function JourneyAxis({ stops }: { stops: ProductLine["journey"] }) {
  const { tr } = useLang();
  if (!stops || stops.length === 0) {
    return <div className="mx-auto h-full w-px" style={{ backgroundColor: "var(--mito-hairline)" }} />;
  }

  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-10 py-10">
      <div
        className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2"
        style={{ backgroundColor: "var(--mito-hairline)" }}
      />
      {stops.map((stop) => (
        <div key={stop.en} className="relative z-10 flex flex-col items-center gap-3">
          <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: "var(--mito-gold)" }} />
          <EditableText as="span" translationKey={stop.translationKey}
            className="max-w-[7rem] text-center text-[0.62rem] uppercase leading-relaxed tracking-[0.24em]"
            style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-body)" }}
          />
        </div>
      ))}
      <EditableText as="span"  className="relative z-10 text-[0.9rem]" style={{ color: "var(--mito-gold)" }}>
        ↓
      </EditableText>
    </div>
  );
}

/** The centred line header from the posters: two-tone wordmark, "LINE", slogan. */
export function LineHeader({ line }: { line: ProductLine }) {
  const { tr } = useLang();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6 }}
      className="relative flex flex-col items-center text-center"
    >
      <EditableText as="h2"
        className="text-[clamp(1.8rem,4vw,3.1rem)] uppercase leading-[1.05] tracking-[0.14em]"
        style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)", fontWeight: 300 }}
      >
        <span style={{ color: "var(--mito-gold)", fontWeight: 600 }}>
          <HyphenText>{line.wordmark.gold}</HyphenText>
        </span>
        <HyphenText>{line.wordmark.rest}</HyphenText></EditableText>

      <EditableText as="span" translationKey="showcase.line"
        className="mt-3 text-[0.7rem] uppercase tracking-[0.42em]"
        style={{ color: "var(--mito-gold)", fontFamily: "var(--font-body)" }}
      />

      <EditableText as="p" translationKey={line.slogan.translationKey}
        className="mt-6 text-[clamp(1rem,1.6vw,1.25rem)]"
        style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-display)", fontStyle: "italic" }}
      />

      <EditableText as="p" translationKey={line.description.translationKey}
        className="mt-5 max-w-2xl text-[0.94rem] leading-relaxed"
        style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)", fontWeight: 300 }}
      />
    </motion.div>
  );
}

/** The wide-tracked gold caption that closes every poster. */
export function LineFootnote({ line }: { line: ProductLine }) {
  const { tr } = useLang();
  return (
    <EditableText as="p" translationKey={line.footnote.translationKey}
      className="mt-16 text-center text-[0.66rem] uppercase tracking-[0.42em]"
      style={{ color: "var(--mito-gold)", fontFamily: "var(--font-body)" }}
    />
  );
}

/** One product line, laid out as its printed poster. */
function LineSection({ line, items }: { line: ProductLine; items: Product[] }) {
  const pair = items.length === 2;

  return (
    // `id` is the anchor the footer links to; `scroll-mt` clears the fixed navbar.
    <section
      id={`line-${line.id}`}
      data-scene-item={`line:${line.id}`}
      className="relative scroll-mt-[76px] overflow-hidden px-6 py-20 lg:px-10 lg:py-28"
    >
      {/* Gold aura behind the title and a reflective floor, as on the posters */}
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[900px] max-w-full -translate-x-1/2 rounded-full blur-[130px]"
        style={{ background: "var(--mito-halo)" }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40"
        style={{ background: "var(--mito-floor)" }}
      />

      <div className="relative mx-auto max-w-[1300px]">
        <LineHeader line={line} />

        {/* Mobile: horizontal snap slider. Each slide is a padded card, so the
            copy never sits flush against the screen or the card edge. */}
        <div className="hide-scrollbar -mx-6 mt-14 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto px-6 pb-2 sm:hidden">
          {items.map((product, i) => (
            <div
              key={product.id}
              className="w-[86%] shrink-0 snap-center rounded-3xl p-6"
              style={{
                backgroundColor: "var(--mito-charcoal)",
                border: "1px solid var(--mito-hairline-faint)",
              }}
            >
              <ProductPanel product={product} index={i} compact />
            </div>
          ))}
        </div>

        {/* Two products: columns split by the treatment journey axis */}
        {pair ? (
          <div className="mt-16 hidden items-stretch gap-10 sm:grid sm:grid-cols-[1fr_auto_1fr] lg:gap-16">
            <ProductPanel product={items[0]} index={0} />
            <JourneyAxis stops={line.journey} />
            <ProductPanel product={items[1]} index={1} />
          </div>
        ) : (
          <div
            className={`mt-16 hidden gap-y-16 sm:grid sm:grid-cols-2 ${
              items.length >= 3 ? "xl:grid-cols-3" : ""
            }`}
          >
            {items.map((product, i) => (
              <div
                key={product.id}
                className={`pe-6 lg:pe-10 ${i > 0 ? "border-s ps-8 lg:ps-12" : ""}`}
                style={i > 0 ? { borderColor: "var(--mito-hairline)" } : undefined}
              >
                <ProductPanel product={product} index={i} />
              </div>
            ))}
          </div>
        )}

        {items.length > 1 && (
          <EditableText as="p"
            className="mt-5 text-center text-[0.68rem] uppercase tracking-[0.28em] sm:hidden"
            style={{ color: "var(--mito-gold-faint)", fontFamily: "var(--font-body)" }}
           translationKey="showcase.swipe" prefix={<>
            ← </>} suffix={<> →
          </>} />
        )}

        <LineFootnote line={line} />
      </div>
    </section>
  );
}

/** A line with no products yet — Liposomes, for now. */
function ComingSoonLine({ line }: { line: ProductLine }) {
  const { tr } = useLang();
  return (
    <section
      id={`line-${line.id}`}
      data-scene-item={`line:${line.id}`}
      className="relative scroll-mt-[76px] overflow-hidden px-6 py-20 lg:px-10 lg:py-28"
    >
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[900px] max-w-full -translate-x-1/2 rounded-full blur-[130px]"
        style={{ background: "var(--mito-halo)" }}
      />
      <div className="relative mx-auto flex max-w-[820px] flex-col items-center text-center">
        <LineHeader line={line} />
        <Sparkles size={24} className="mt-10" style={{ color: "var(--mito-gold-soft)" }} />
        <p className="mt-4 text-[1.15rem]" style={{ color: "var(--mito-cream)" }}>
          <EditableText translationKey={line.name.translationKey} /> — <EditableText translationKey="catalog.cs.dev" />
        </p>
        <EditableText as="p" translationKey="catalog.cs.body"
          className="mt-3 max-w-xl text-[0.94rem] leading-relaxed"
          style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)", fontWeight: 300 }}
        />
        <EditableText as={Link} translationKey="catalog.notify"
          to="/#contact"
          className="btn-outline-gold focus-ring mt-8 inline-flex items-center rounded-full px-6 py-2.5 text-[0.74rem] uppercase tracking-[0.2em] transition-transform hover:scale-[1.03]"
        />
        <LineFootnote line={line} />
      </div>
    </section>
  );
}

/**
 * The whole collection — this is the catalogue. Filter chips select a single
 * line; each line is then laid out as its printed poster.
 */
function ComponentImplementation({ products }: { products: Product[] }) {
  const { tr } = useLang();
  const [filter, setFilter] = useState<"all" | LineId>("all");

  const groups = useMemo(
    () =>
      productLines
        .filter((line) => filter === "all" || line.id === filter)
        .map((line) => ({ line, items: products.filter((p) => p.line === line.id) })),
    [filter, products]
  );

  return (
    <div id="collection" className="scroll-mt-[76px]" style={{ backgroundColor: "var(--mito-black)" }}>
      {/* Line filter — the catalogue lives here, on the home page */}
      <div className="mx-auto max-w-[1300px] px-6 pt-20 lg:px-10 lg:pt-28">
        <div className="mx-auto mb-10 max-w-[760px] text-center">
          <EditableText as="div" translationKey="showcase.kicker"
            className="text-[0.7rem] uppercase tracking-[0.42em]"
            style={{ color: "var(--mito-gold)", fontFamily: "var(--font-body)" }}
          />
          <EditableText as="h2" translationKey="showcase.title"
            className="mt-4"
            style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)" }}
          />
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {(["all", ...productLines.map((l) => l.id)] as const).map((f) => {
            const on = f === filter;
            const label = f === "all" ? "catalog.all" : productLines.find((l) => l.id === f)!.name.translationKey;
            return (
              <EditableText as="button"
                key={f}
                onClick={() => setFilter(f)}
                className="focus-ring rounded-full px-5 py-2 text-[0.74rem] uppercase tracking-[0.16em] transition-all"
                style={{
                  border: `1px solid ${on ? "var(--mito-gold)" : "var(--mito-hairline-cream)"}`,
                  backgroundColor: on ? "var(--mito-gold)" : "transparent",
                  color: on ? "var(--mito-on-gold)" : "var(--mito-text-body)",
                  fontFamily: "var(--font-body)",
                }}
               translationKey={label} />
            );
          })}
        </div>
      </div>

      {groups.map(({ line, items }) =>
        items.length > 0 ? (
          <LineSection key={line.id} line={line} items={items} />
        ) : (
          <ComingSoonLine key={line.id} line={line} />
        )
      )}
    </div>
  );
}

// Keep the public parts attached to each implementation when a new version is copied.
export const Component = Object.assign(ComponentImplementation, { LineHeader, LineFootnote });
