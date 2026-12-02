import { EditableText } from "@app/versioning/EditableText";
import { motion } from "motion/react";
import { Atom, Microscope, Layers, ShieldCheck } from "lucide-react";
import type { ScienceKey } from "./Component.dict";

const pillars: { icon: typeof Atom; title: ScienceKey; body: ScienceKey }[] = [
  { icon: Atom, title: "science.p1.title", body: "science.p1.body" },
  { icon: Microscope, title: "science.p2.title", body: "science.p2.body" },
  { icon: Layers, title: "science.p3.title", body: "science.p3.body" },
  { icon: ShieldCheck, title: "science.p4.title", body: "science.p4.body" },
];

export function Component() {
  return (
    <section
      id="science"
      className="scroll-mt-[76px] relative overflow-hidden py-28 lg:py-36"
      style={{ backgroundColor: "var(--mito-black)" }}
    >
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[820px] -translate-x-1/2 rounded-full blur-[160px]"
        style={{ background: "var(--mito-halo-aura)" }}
      />

      <div className="relative mx-auto max-w-[1200px] px-6 lg:px-10">
        <div className="mx-auto max-w-[680px] text-center">
          <EditableText as="span" translationKey="science.kicker"  className="text-[0.74rem] uppercase tracking-[0.3em]" style={{ color: "var(--mito-gold)" }}/>
          <EditableText as="h2" translationKey="science.title"
            className="mt-6 text-[clamp(2rem,4.6vw,3.4rem)] leading-[1.1]"
            style={{ color: "var(--mito-cream)", fontWeight: 400 }}
          />
        </div>

        <div
          className="mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-2xl sm:grid-cols-2 lg:grid-cols-4"
          style={{ backgroundColor: "var(--mito-gold-line)" }}
        >
          {pillars.map((p, i) => (
            <motion.div
              key={p.title}
              data-scene-item={p.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: i * 0.08 }}
              className="p-9"
              style={{ backgroundColor: "var(--mito-ink)" }}
            >
              <span
                className="mb-6 flex h-12 w-12 items-center justify-center rounded-full"
                style={{ border: "1px solid var(--mito-gold-rim)", color: "var(--mito-gold-soft)" }}
              >
                <p.icon size={22} />
              </span>
              <EditableText as="h3" translationKey={p.title}  className="text-[1.25rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
              <EditableText as="p" translationKey={p.body}
                className="mt-3 text-[0.92rem] leading-relaxed"
                style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)", fontWeight: 300 }}
              />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
