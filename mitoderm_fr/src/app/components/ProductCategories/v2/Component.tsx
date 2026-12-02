import type { DictKey } from "@i18n/dictionary";
import { EditableText } from "@app/versioning/EditableText";
import { useState } from "react";
import { Link } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { products, splitByUse, type LineId, type Product } from "@data/products";
import { useLang } from "@i18n/i18n";
import type { ProductCategoriesKey } from "./Component.dict";

type Category = {
  /** The line section this card scrolls to. */
  line: LineId;
  title: ProductCategoriesKey;
  /** Second title line, where the name runs over two rows. */
  line2?: ProductCategoriesKey;
  sub: ProductCategoriesKey;
  /** Product ids shown in the card, in display order. */
  shots: string[];
};

const categories: Category[] = [
  {
    line: "biospicules",
    title: "cats.1.title",
    sub: "cats.1.sub",
    shots: [
      "biospicule-serum-renew",
      "biospicule-serum-defense",
      "spicule-serum-micro-boost",
      "derma-recovery-cream",
    ],
  },
  {
    line: "face",
    title: "cats.2.title",
    line2: "cats.2.line2",
    sub: "cats.2.sub",
    shots: ["v-tech-system", "exocell-mask", "exotech-gel", "exonad"],
  },
  {
    line: "hair",
    title: "cats.3.title",
    line2: "cats.3.line2",
    sub: "cats.3.sub",
    shots: ["exosignal-hair", "exosignal-spray"],
  },
  {
    line: "devices",
    title: "cats.4.title",
    sub: "cats.4.sub",
    shots: ["mitoscan", "mitopen"],
  },
];

/**
 * The catalogue entry screen: four equal cards, one per line. Pressing a card
 * expands it to reveal that line's products, grouped by professional / home
 * use; every product links to its own page.
 */
export function Component() {
  const { t } = useLang();
  const [open, setOpen] = useState<LineId | null>(null);

  return (
    <section
      id="categories"
      className="scroll-mt-[76px] px-6 py-20 lg:px-10 lg:py-28"
      style={{ backgroundColor: "var(--mito-ink)" }}
    >
      <div className="mx-auto max-w-[1300px]">
        <div className="flex items-center gap-4">
          <EditableText as="span" translationKey="cats.kicker"
            className="text-[0.7rem] uppercase tracking-[0.28em]"
            style={{ color: "var(--mito-gold)", fontFamily: "var(--font-body)" }}
          />
          <span className="h-px w-10" style={{ backgroundColor: "var(--mito-gold-edge)" }} />
        </div>

        <EditableText as={motion.h2} translationKey="cats.title"
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7 }}
          className="mt-6 max-w-2xl text-[clamp(2.1rem,4.6vw,3.3rem)] leading-[1.08]"
          style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)", fontWeight: 300 }}
        />

        <EditableText as="p" translationKey="cats.intro"
          className="mt-5 max-w-xl text-[1.02rem] leading-relaxed"
          style={{ color: "var(--mito-text-low)", fontFamily: "var(--font-body)", fontWeight: 300 }}
        />

        <div className="mt-14 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          {categories.map((c, i) => (
            <CategoryCard
              key={c.line}
              category={c}
              index={i}
              open={open === c.line}
              onToggle={() => setOpen((cur) => (cur === c.line ? null : c.line))}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function CategoryCard({
  category,
  index,
  open,
  onToggle,
}: {
  category: Category;
  index: number;
  open: boolean;
  onToggle: () => void;
}) {
  const { t } = useLang();
  const items = category.shots
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));
  const { professional, home } = splitByUse(items);
  const panelId = `cat-panel-${category.line}`;

  return (
    <motion.div
      data-scene-item={`category:${category.line}`}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.55, delay: (index % 2) * 0.08 }}
      className="group relative flex flex-col overflow-hidden rounded-2xl"
      style={{
        backgroundColor: "var(--mito-charcoal)",
        border: `1px solid ${open ? "var(--mito-gold-rim)" : "var(--mito-hairline-faint)"}`,
      }}
    >
      {/* Gold pool the pack shots stand in */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 opacity-70 transition-opacity duration-700 group-hover:opacity-100"
        style={{
          background: "var(--mito-gold-sheet)",
          maskImage: "linear-gradient(to top, #000 25%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to top, #000 25%, transparent 100%)",
        }}
      />

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? t("cats.close") : t("cats.open")}
        className="focus-ring relative flex w-full flex-col p-8 pb-5 text-start lg:p-10 lg:pb-5"
      >
        <div className="flex items-start justify-between gap-4">
          <h3
            className="text-[clamp(1.6rem,2.8vw,2.15rem)] leading-[1.12]"
            style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)", fontWeight: 400 }}
          >
            <EditableText translationKey={category.title} />
            {category.line2 && (
              <>
                <br />
                <EditableText translationKey={category.line2} />
              </>
            )}
          </h3>
          <span
            className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-500"
            style={{
              border: "1px solid var(--mito-gold-edge)",
              color: "var(--mito-gold)",
              transform: open ? "rotate(180deg)" : "none",
            }}
          >
            <ChevronDown size={17} />
          </span>
        </div>

        <span className="mt-5 block h-px w-10" style={{ backgroundColor: "var(--mito-gold)" }} />

        <EditableText as="p" translationKey={category.sub}
          className="mt-5 max-w-md text-[0.95rem] leading-relaxed"
          style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-body)", fontWeight: 300 }}
        />

      </button>

      <ul className="relative mx-4 mb-6 grid grid-cols-1 sm:mx-6 sm:grid-cols-2">
        {items.map((product) => (
          <li
            key={product.id}
            data-scene-item={`thumbnail:${product.id}`}
            data-scene-label={product.name}
            className="min-w-0 border-[var(--mito-hairline-faint)] [&:not(:first-child)]:border-t sm:[&:nth-child(even)]:border-s sm:[&:nth-child(2)]:border-t-0"
          >
            <Link
              to={`/product/${product.id}`}
              className="focus-ring group/product flex h-full flex-col p-4 sm:p-5"
            >
              <span className={`flex items-center justify-center sm:h-44 ${category.line === "hair" || category.line === "devices" ? "h-[170px]" : "h-[120px]"}`}>
                <img
                  src={product.image}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-contain transition-transform duration-500 group-hover/product:-translate-y-1 motion-reduce:transform-none"
                  style={{ filter: "drop-shadow(0 14px 26px var(--mito-glow-soft))" }}
                />
              </span>
              <span className="mt-5 block text-[0.85rem] uppercase tracking-[0.08em]" style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)" }}>
                {product.name}
              </span>
              <EditableText as="span" translationKey={product.subtitle.translationKey}
                className="mt-1 block text-[0.75rem] leading-relaxed"
                style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)" }}
              />
              <EditableText as="span" translationKey={product.tagline.translationKey}
                className="mt-1 block text-[0.75rem] leading-relaxed"
                style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)" }}
              />
              <span className="mt-3 inline-flex items-center gap-2 text-[0.65rem] uppercase tracking-[0.18em]" style={{ color: "var(--mito-gold)" }}>
                <EditableText translationKey="cats.learnmore" /> <ArrowRight size={13} aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {/* Expanded panel: products by use, each linking to its own page */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            key="panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="relative overflow-hidden"
          >
            <div className="px-8 pb-8 lg:px-10 lg:pb-10">
              <span
                className="mb-6 block h-px w-full"
                style={{ backgroundColor: "var(--mito-hairline-faint)" }}
              />
              {professional.length > 0 && (
                <UseGroup
                  label="use.professional"
                  labelColor="var(--mito-gold)"
                  products={professional}
                />
              )}
              {home.length > 0 && (
                <UseGroup
                  label="use.home"
                  labelColor="var(--mito-text-quiet)"
                  products={home}
                  className={professional.length > 0 ? "mt-8" : ""}
                />
              )}

              <a
                href={`#line-${category.line}`}
                className="focus-ring mt-8 inline-flex items-center gap-2 text-[0.74rem] uppercase tracking-[0.2em]"
                style={{ color: "var(--mito-gold)" }}
              >
                <EditableText translationKey="cats.explore" />
                <ArrowRight size={15} /></a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function UseGroup({
  label,
  labelColor,
  products: list,
  className = "",
}: {
  label: DictKey;
  labelColor: string;
  products: Product[];
  className?: string;
}) {
  return (
    <div className={className}>
      <EditableText as="span"
        className="text-[0.66rem] uppercase tracking-[0.24em]"
        style={{ color: labelColor, fontFamily: "var(--font-body)" }}
       translationKey={label} />
      <span className="mt-2 mb-4 block h-px w-8" style={{ backgroundColor: "var(--mito-gold-edge)" }} />
      <ul className="flex flex-col gap-3">
        {list.map((p, i) => (
          <motion.li
            key={p.id}
            data-scene-item={`product:${p.id}`}
            data-scene-label={p.name}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.35, delay: i * 0.06 }}
          >
            <Link
              to={`/product/${p.id}`}
              className="focus-ring group/row flex items-center gap-4 rounded-2xl p-3 transition-colors"
              style={{ border: "1px solid var(--mito-hairline-faint)" }}
            >
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl p-1.5"
                style={{ backgroundColor: "var(--mito-ink)" }}
              >
                <img src={p.image} alt="" className="h-full w-full object-contain" />
              </span>
              <span className="min-w-0 flex-1">
                <EditableText as="span"
                  className="block truncate text-[0.98rem]"
                  style={{ color: "var(--mito-cream)", fontWeight: 400 }}
                >
                  {p.name}
                </EditableText>
                <EditableText as="span" translationKey={p.subtitle.translationKey}
                  className="block truncate text-[0.8rem]"
                  style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)", fontWeight: 300 }}
                />
              </span>
              <ArrowRight
                size={16}
                className="shrink-0 transition-transform group-hover/row:translate-x-1"
                style={{ color: "var(--mito-gold)" }}
              />
            </Link>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
