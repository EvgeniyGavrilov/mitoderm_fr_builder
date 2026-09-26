import type { DictKey } from "@i18n/dictionary";
import { EditableText } from "@app/versioning/EditableText";
import { motion } from "motion/react";

export function PageHeader({
  kicker,
  title,
  intro,
}: {
  kicker: DictKey;
  title: DictKey;
  intro: DictKey;
}) {
  return (
    <section
      className="relative overflow-hidden pt-40 pb-20 lg:pt-48 lg:pb-28"
      style={{ backgroundColor: "var(--mito-black)" }}
    >
      <div
        className="pointer-events-none absolute -right-32 top-10 h-[460px] w-[460px] rounded-full blur-[140px]"
        style={{ background: "var(--mito-halo-gold)" }}
      />
      <div
        className="pointer-events-none absolute -left-32 top-40 h-[360px] w-[360px] rounded-full blur-[140px]"
        style={{ background: "var(--mito-halo-orchid)" }}
      />
      <div className="relative mx-auto max-w-[1100px] px-6 lg:px-10">
        <EditableText as={motion.span}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
          className="text-[0.74rem] uppercase tracking-[0.3em]"
          style={{ color: "var(--mito-gold)" }}
          translationKey={kicker}
        />
        <EditableText as={motion.h1}
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.08 }}
          className="mt-6 max-w-[860px] text-[clamp(2.4rem,5.5vw,4.4rem)] leading-[1.05]"
          style={{ color: "var(--mito-cream)", fontWeight: 400 }}
          translationKey={title}
        />
        <EditableText as={motion.p}
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.16 }}
          className="mt-7 max-w-xl text-[1.08rem] leading-relaxed"
          style={{ color: "var(--mito-text-low)", fontFamily: "var(--font-body)", fontWeight: 300 }}
          translationKey={intro}
        />
      </div>
    </section>
  );
}
