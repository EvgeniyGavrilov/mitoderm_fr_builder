import { EditableInput } from "@app/versioning/EditableInput";
import { EditableText } from "@app/versioning/EditableText";
import { useState } from "react";
import { motion } from "motion/react";

export function Component() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <section
      id="contact"
      className="scroll-mt-[76px] relative overflow-hidden py-28 lg:py-40"
      style={{ background: "var(--mito-gold-sheet)" }}
    >
      <div
        className="pointer-events-none absolute -right-32 top-0 h-[420px] w-[420px] rounded-full blur-[120px]"
        style={{ background: "var(--mito-halo-strong)" }}
      />
      <div className="relative mx-auto max-w-[760px] px-6 text-center lg:px-10">
        <EditableText as="span" translationKey="cta.kicker"  className="text-[0.74rem] uppercase tracking-[0.3em]" style={{ color: "var(--mito-gold-soft)" }}/>
        <EditableText as="h2" translationKey="cta.title"
          className="mt-6 text-[clamp(2.2rem,5vw,3.8rem)] leading-[1.08]"
          style={{ color: "var(--mito-cream)", fontWeight: 400 }}
        />
        <EditableText as="p" translationKey="cta.desc"
          className="mx-auto mt-6 max-w-md text-[1.05rem] leading-relaxed"
          style={{ color: "var(--mito-text-mid)", fontFamily: "var(--font-body)", fontWeight: 300 }}
        />

        {sent ? (
          <EditableText as={motion.p} translationKey="cta.thanks"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-10 text-[1.05rem]"
            style={{ color: "var(--mito-gold-soft)" }}
          />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (email.trim()) setSent(true);
            }}
            className="mx-auto mt-10 flex max-w-md flex-col gap-3 sm:flex-row"
          >
            <EditableInput
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholderKey="cta.placeholder"
              className="focus-ring flex-1 rounded-full px-6 py-3.5 outline-none"
              style={{
                backgroundColor: "var(--mito-cream-wash)",
                border: "1px solid var(--mito-gold-edge)",
                color: "var(--mito-cream)",
              }}
            />
            <EditableText as="button" translationKey="cta.button"
              type="submit"
              className="focus-ring rounded-full px-8 py-3.5 text-[0.8rem] uppercase tracking-[0.2em] transition-transform hover:scale-[1.03]"
              style={{ backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }}
            />
          </form>
        )}
      </div>
    </section>
  );
}
