import { EditableText } from "@app/versioning/EditableText";
import { motion } from "motion/react";
import type { LineId } from "@data/products";
import type { TechExplainerKey } from "./TechExplainer.dict";

/**
 * Line-aware "what is this technology" section. Answers, in the brand voice,
 * what a spicule / synthetic exosome / signalling treatment / device actually
 * is, with three short descriptive steps. Text carries no medical claims.
 */

/** Maps a line to its explainer key group. Face and peeling share the copy. */
function groupFor(line: LineId): "biospicules" | "face" | "hair" | "devices" {
  if (line === "peeling") return "face";
  if (line === "biospicules" || line === "hair" || line === "devices") return line;
  return "face";
}

export function TechExplainer({ id, line }: { id?: string; line: LineId }) {
  const g = groupFor(line);
  const k = (suffix: string) => `tech.${g}.${suffix}` as TechExplainerKey;

  const steps = [1, 2, 3].map((n) => ({
    title: k(`${n}.title`),
    body: k(`${n}.body`),
  }));

  return (
    <section
      id={id}
      className="px-6 py-20 lg:px-10 lg:py-28"
      style={{ backgroundColor: "var(--mito-ink)" }}
    >
      <div className="mx-auto max-w-[1100px]">
        <div className="flex items-center gap-4">
          <EditableText as="span" translationKey={k("kicker")}
            className="text-[0.7rem] uppercase tracking-[0.28em]"
            style={{ color: "var(--mito-gold)", fontFamily: "var(--font-body)" }}
          />
          <span className="h-px w-10" style={{ backgroundColor: "var(--mito-gold-edge)" }} />
        </div>

        <EditableText as={motion.h2} translationKey={k("title")}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6 }}
          className="mt-6 max-w-2xl text-[clamp(2rem,4.4vw,3.1rem)] leading-[1.08]"
          style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)", fontWeight: 300 }}
        />

        <EditableText as="p" translationKey={k("lead")}
          className="mt-6 max-w-2xl text-[1.05rem] leading-relaxed"
          style={{ color: "var(--mito-text-body)", fontFamily: "var(--font-body)", fontWeight: 300 }}
        />

        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-3">
          {steps.map((s, i) => (
            <motion.div
              key={s.title}
              id={id ? `${id}-${i}` : undefined}
              data-scene-item={s.title}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="rounded-3xl p-8"
              style={{
                backgroundColor: "var(--mito-charcoal)",
                border: "1px solid var(--mito-hairline-faint)",
              }}
            >
              <span
                className="block text-[1.4rem] leading-none"
                style={{ color: "var(--mito-gold)", fontFamily: "var(--font-display)", fontWeight: 300 }}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <EditableText as="h3" translationKey={s.title}  className="mt-5 text-[1.2rem]" style={{ color: "var(--mito-cream)", fontWeight: 400 }}/>
              <EditableText as="p" translationKey={s.body}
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
