import { EditableText } from "@app/versioning/EditableText";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { ArrowLeft } from "lucide-react";
import type { Product, ProductLine } from "@data/products";
import { HyphenText } from "@components/HyphenText";
import { useLang } from "@i18n/i18n";
import "./Component.css";

export type Props = { product: Product; line?: ProductLine };

export function Component({ product, line }: Props) {
  const { tr } = useLang();
  const [shot, setShot] = useState(0);
  // Смена товара не должна оставлять выбранный снимок от предыдущего товара.
  useEffect(() => setShot(0), [product.id]);
  const views = product.images ?? (product.image ? [product.image] : []);
  return (
    <section
      className="relative overflow-hidden pt-32 lg:pt-40"
      style={{ background: "linear-gradient(180deg, var(--mito-black), var(--mito-ink))" }}
    >
      YOOYOYO
      <div
        className="pointer-events-none absolute left-1/2 top-20 h-[420px] w-[420px] -translate-x-1/2 rounded-full blur-[130px]"
        style={{ background: "radial-gradient(circle, var(--mito-glow-soft), transparent 70%)" }}
      />
      <div className="relative mx-auto max-w-[1200px] px-6 lg:px-10">
        <Link
          to="/#collection"
          className="focus-ring mb-10 inline-flex items-center gap-2 text-[0.76rem] uppercase tracking-[0.2em]"
          style={{ color: "var(--mito-gold-soft)" }}
        >
          <ArrowLeft size={15} /> <EditableText translationKey="ProductOverview.back" />
        </Link>

        <div className="grid grid-cols-1 items-center gap-12 pb-16 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7 }}
            className="relative flex justify-center"
          >
            <div className="flex flex-col items-center gap-6">
              {views[Math.min(shot, views.length - 1)] ? (
                <img
                  src={views[Math.min(shot, views.length - 1)]}
                  alt={`${product.name} — ${tr(product.subtitle)}`}
                  className="max-h-[440px] w-auto max-w-[80%] object-contain drop-shadow-2xl"
                />
              ) : (
                <EditableText as="span" translationKey="ProductOverview.comingSoon"
                  className="text-[0.7rem] uppercase tracking-[0.28em]"
                  style={{ color: "var(--mito-gold-faint)", fontFamily: "var(--font-body)" }}
                />
              )}

              {/* Carton / bottle switch */}
              {views.length > 1 && (
                <div className="flex gap-3">
                  {views.map((v, i) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setShot(i)}
                      aria-label={`${product.name} — ${i + 1}`}
                      className="focus-ring h-16 w-16 overflow-hidden rounded-xl p-1.5 transition-opacity"
                      style={{
                        border: `1px solid ${i === shot ? "var(--mito-gold)" : "var(--mito-hairline)"}`,
                        backgroundColor: "var(--mito-charcoal)",
                        opacity: i === shot ? 1 : 0.6,
                      }}
                    >
                      <img src={v} alt="" className="h-full w-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
          >
            <div className="mb-4 flex items-center gap-3">
              {line && <EditableText as="span" translationKey={line.name.translationKey} className="text-[0.72rem] uppercase tracking-[0.26em]" style={{ color: "var(--mito-gold)" }} />}
              {product.badge && (
                <EditableText as="span" translationKey={product.badge.translationKey}
                  className="rounded-full px-3 py-0.5 text-[0.62rem] uppercase tracking-[0.2em]"
                  style={{ border: "1px solid var(--mito-gold-faint)", color: "var(--mito-gold-soft)" }}
                />
              )}
              <EditableText as="span" translationKey={product.use === "professional" ? "use.professional" : "use.home"}
                className="rounded-full px-3 py-0.5 text-[0.62rem] uppercase tracking-[0.2em]"
                style={
                  product.use === "professional"
                    ? { backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }
                    : { border: "1px solid var(--mito-gold-faint)", color: "var(--mito-gold-soft)" }
                }
              />
            </div>
            <EditableText as="h1"  className="text-[clamp(2.4rem,5vw,4rem)] leading-[1.02]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}>
              <HyphenText>{product.name}</HyphenText></EditableText>
            <EditableText as="p" translationKey={product.tagline.translationKey}
              className="mt-3 text-[1.25rem]"
              style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-display)", fontStyle: "italic" }}
            />
            <EditableText as="p" translationKey={product.description.translationKey}
              className="mt-6 max-w-lg text-[1.05rem] leading-relaxed"
              style={{ color: "var(--mito-text-body)", fontFamily: "var(--font-body)", fontWeight: 300 }}
            />

            <EditableText as={Link} translationKey="ProductOverview.consult"
              to="/#contact"
              className="focus-ring mt-9 inline-flex items-center rounded-full px-8 py-3.5 text-[0.8rem] uppercase tracking-[0.2em] transition-transform hover:scale-[1.03]"
              style={{ backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }}
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
