import { EditableText } from "@app/versioning/EditableText";
import { motion } from "motion/react";
import type { WhyMitodermKey } from "./WhyMitoderm.dict";

/** Three numbered reasons, in the order the reference lays them out. */
const reasons: { n: string; title: WhyMitodermKey; body: WhyMitodermKey }[] = [
  { n: "01", title: "why.1.title", body: "why.1.body" },
  { n: "02", title: "why.2.title", body: "why.2.body" },
  { n: "03", title: "why.3.title", body: "why.3.body" },
];

export function WhyMitoderm({ id = "why" }: { id?: string } = {}) {

  return (
    <section
      id={id}
      className="scroll-mt-[76px] px-6 py-20 lg:px-10 lg:py-28"
      style={{ backgroundColor: "var(--mito-black)" }}
    >
      <div className="mx-auto max-w-[1300px]">
        {/* Numbered eyebrow: index — rule — label */}
        <div className="flex items-center gap-5">
          <EditableText as="span" translationKey="why.index"
            className="text-[0.78rem] tracking-[0.12em]"
            style={{ color: "var(--mito-gold)", fontFamily: "var(--font-body)" }}
          />
          <span className="h-px w-10" style={{ backgroundColor: "var(--mito-gold-edge)" }} />
          <EditableText as="span" translationKey="why.kicker"
            className="text-[0.72rem] uppercase tracking-[0.26em]"
            style={{ color: "var(--mito-text-quiet)", fontFamily: "var(--font-body)" }}
          />
        </div>

        <EditableText as={motion.h2} translationKey="why.title"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6 }}
          className="mt-8 text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.05]"
          style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)", fontWeight: 300 }}
        />

        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {reasons.map((r, i) => (
            <motion.div
              key={r.n}
              id={`${id}-${i}`}
              data-scene-item={r.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.55, delay: i * 0.08 }}
              className="rounded-3xl p-9"
              style={{
                backgroundColor: "var(--mito-charcoal)",
                border: "1px solid var(--mito-hairline-faint)",
              }}
            >
              <EditableText as="span"
                className="block text-[1.9rem] leading-none"
                style={{ color: "var(--mito-gold)", fontFamily: "var(--font-display)", fontWeight: 300 }}
              >
                {r.n}
              </EditableText>
              <EditableText as="h3" translationKey={r.title}
                className="mt-6 text-[1.3rem]"
                style={{ color: "var(--mito-cream)", fontWeight: 400 }}
              />
              <EditableText as="p" translationKey={r.body}
                className="mt-4 text-[0.95rem] leading-relaxed"
                style={{
                  color: "var(--mito-text-faint)",
                  fontFamily: "var(--font-body)",
                  fontWeight: 300,
                }}
              />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
