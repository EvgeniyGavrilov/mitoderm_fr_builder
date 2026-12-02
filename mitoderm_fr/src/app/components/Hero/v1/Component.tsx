import { motion } from "motion/react";
import { ArrowDown } from "lucide-react";
import { ProductSpotlight } from "@components/ProductSpotlight";

/**
 * First screen: the interactive family shot, nothing else.
 * The brand statement lives in `Intro`, directly below — the photograph already
 * carries the MITODERM wordmark, so overlaid copy only competed with it.
 */
export function Component() {
  return (
    <section
      id="top"
      className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden"
      style={{ backgroundColor: "var(--mito-black)" }}
    >
      <ProductSpotlight />

      {/* Bottom scrim blending the photograph into the page background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: "linear-gradient(to top, var(--mito-black) 1%, transparent 26%)",
        }}
      />

      <div className="pointer-events-none relative z-10 flex justify-center pb-8">
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          style={{ color: "var(--mito-gold-soft)" }}
        >
          <ArrowDown size={20} />
        </motion.div>
      </div>
    </section>
  );
}
