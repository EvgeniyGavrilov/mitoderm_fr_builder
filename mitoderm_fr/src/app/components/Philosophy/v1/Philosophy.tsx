import { EditableText } from "@app/versioning/EditableText";
import { motion } from "motion/react";
import type { PhilosophyKey } from "./Philosophy.dict";

const stats: { value: string; label: PhilosophyKey }[] = [
  { value: "12", label: "philo.stat.products" },
  { value: "100%", label: "philo.stat.grade" },
  { value: "1", label: "philo.stat.ecosystem" },
];

export function Philosophy() {
  return (
    <section
      id="philosophy"
      className="scroll-mt-[76px] relative overflow-hidden py-28 lg:py-40"
      style={{ backgroundColor: "var(--mito-paper)" }}
    >
      <div className="mx-auto max-w-[1100px] px-6 text-center lg:px-10">
        <EditableText as={motion.span} translationKey="philo.kicker"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-[0.74rem] uppercase tracking-[0.3em]"
          style={{ color: "var(--mito-gold-deep)" }}
        />

        <EditableText as={motion.h2} translationKey="philo.quote"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="mx-auto mt-8 max-w-[920px] text-[clamp(1.9rem,4.4vw,3.4rem)] leading-[1.18]"
          style={{ color: "var(--mito-ink)", fontWeight: 400 }}
        />

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.15 }}
          className="mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-2xl sm:grid-cols-3"
          style={{ border: "1px solid var(--mito-ink-wash)", backgroundColor: "var(--mito-ink-wash)" }}
        >
          {stats.map((s) => (
            <div key={s.label} className="px-8 py-12" style={{ backgroundColor: "var(--mito-paper)" }}>
              <EditableText as="div"
                className="text-[3rem] leading-none"
                style={{ color: "var(--mito-ink)", fontFamily: "var(--font-display)" }}
              >
                {s.value}
              </EditableText>
              <EditableText as="div" translationKey={s.label}
                className="mt-3 text-[0.78rem] uppercase tracking-[0.22em]"
                style={{ color: "var(--mito-on-paper-muted)" }}
              />
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
