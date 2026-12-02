import { EditableText } from "@app/versioning/EditableText";
import { motion } from "motion/react";
import { Link } from "react-router";

/**
 * The brand statement that used to sit on top of the hero photograph.
 * Moved below the family shot and centred, so it no longer competes with the
 * MITODERM wordmark that is already part of the image.
 */
export function Component() {

  return (
    <section
      className="relative overflow-hidden py-24 lg:py-32"
      style={{ backgroundColor: "var(--mito-black)" }}
    >
      {/* Soft gold aura behind the statement */}
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[820px] max-w-full -translate-x-1/2 rounded-full blur-[120px]"
        style={{ background: "var(--mito-halo)" }}
      />

      <div className="relative mx-auto flex max-w-[900px] flex-col items-center px-6 text-center lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7 }}
          className="inline-flex items-center gap-3 rounded-full px-4 py-1.5"
          style={{ border: "1px solid var(--mito-hairline)" }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--mito-gold)" }} />
          <EditableText as="span" translationKey="hero.badge"
            className="text-[0.68rem] uppercase tracking-[0.26em]"
            style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-body)" }}
          />
        </motion.div>

        <motion.h2
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, delay: 0.1 }}
          className="mt-8 text-[clamp(2.4rem,5.4vw,4.4rem)] leading-[1.02]"
          style={{ color: "var(--mito-cream)", fontWeight: 500 }}
        >
          <EditableText translationKey="hero.title1" />
          <br />
          <EditableText as="span" translationKey="hero.title2"
            style={{
              background:
                "linear-gradient(100deg, var(--mito-gold-soft), var(--mito-gold), var(--mito-gold-deep))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              fontStyle: "italic",
            }}
          />
        </motion.h2>

        <EditableText as={motion.p} translationKey="hero.desc"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, delay: 0.22 }}
          className="mt-7 max-w-[620px] text-[1rem] leading-relaxed"
          style={{ color: "var(--mito-text-muted)", fontFamily: "var(--font-body)", fontWeight: 300 }}
        />

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, delay: 0.34 }}
          className="mt-10 flex flex-col items-center gap-5 sm:flex-row sm:justify-center"
        >
          <EditableText as="a" translationKey="hero.cta1"
            href="#collection"
            className="focus-ring inline-flex items-center rounded-full px-8 py-3.5 text-[0.8rem] uppercase tracking-[0.2em] transition-transform hover:scale-[1.03]"
            style={{
              backgroundColor: "var(--mito-gold)",
              color: "var(--mito-on-gold)",
              fontFamily: "var(--font-body)",
            }}
          />
        </motion.div>
      </div>
    </section>
  );
}
