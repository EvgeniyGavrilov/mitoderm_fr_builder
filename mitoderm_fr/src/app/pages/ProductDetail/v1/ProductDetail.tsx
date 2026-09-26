import { EditableText } from "@app/versioning/EditableText";
import { useState } from "react";
import { useParams, Link, Navigate } from "react-router";
import { motion } from "motion/react";
import { Check, ArrowLeft } from "lucide-react";
import { products, productLines } from "@data/products";
import { HyphenText } from "@components/HyphenText";
import { TechExplainer } from "@components/TechExplainer";
import { WhyMitoderm } from "@components/WhyMitoderm";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";

export function ProductDetail() {
  const { id } = useParams();
  const { tr } = useLang();
  const product = products.find((p) => p.id === id);
  const [shot, setShot] = useState(0);

  useDocumentMeta(product ? product.name : "", product ? tr(product.subtitle) : undefined);

  if (!product) return <Navigate to="/#collection" replace />;

  const line = productLines.find((l) => l.id === product.line);
  const views = product.images ?? (product.image ? [product.image] : []);
  const related = products.filter((p) => p.line === product.line && p.id !== product.id);

  return (
    <div style={{ backgroundColor: "var(--mito-ink)" }}>
      <section
        className="relative overflow-hidden pt-32 lg:pt-40"
        style={{ background: "linear-gradient(180deg, var(--mito-black), var(--mito-ink))" }}
      >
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
            <ArrowLeft size={15} /> <EditableText translationKey="catalog.back" />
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
                  <EditableText as="span" translationKey="catalog.comingsoon"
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

              <EditableText as={Link} translationKey="catalog.consult"
                to="/#contact"
                className="focus-ring mt-9 inline-flex items-center rounded-full px-8 py-3.5 text-[0.8rem] uppercase tracking-[0.2em] transition-transform hover:scale-[1.03]"
                style={{ backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }}
              />
            </motion.div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="mx-auto max-w-[1200px] px-6 lg:px-10">
          <EditableText as="h2" translationKey="catalog.highlights"  className="text-[1.4rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
          <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {product.highlights.map((h) => (
              <li
                key={h.en}
                className="flex items-start gap-3 rounded-2xl p-6"
                style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-gold-wash)" }}
              >
                <span
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                  style={{ border: "1px solid var(--mito-gold-faint)" }}
                >
                  <Check size={13} style={{ color: "var(--mito-gold-soft)" }} />
                </span>
                <EditableText as="span" translationKey={h.translationKey}  className="text-[0.98rem]" style={{ color: "var(--mito-text-soft)" }}/>
              </li>
            ))}
          </ul>

          {related.length > 0 && (
            <>
              <EditableText as="h2" translationKey="catalog.related"  className="mb-8 mt-20 text-[1.4rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((p) => (
                  <Link
                    key={p.id}
                    to={`/product/${p.id}`}
                    className="group focus-ring flex flex-col overflow-hidden rounded-2xl"
                    style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-gold-wash)" }}
                  >
                    <div
                      className="flex h-52 items-center justify-center"
                      style={{ background: "radial-gradient(120% 100% at 50% 0%, var(--mito-gold-wash), transparent 70%)" }}
                    >
                      {p.image && (
                        <img
                          src={p.image}
                          alt={p.name}
                          loading="lazy"
                          className="max-h-[75%] w-auto max-w-[70%] object-contain transition-transform duration-500 group-hover:scale-105"
                        />
                      )}
                    </div>
                    <div className="p-6">
                      <EditableText as="span" translationKey={p.use === "professional" ? "use.professional" : "use.home"}
                        className="inline-block rounded-full px-2.5 py-0.5 text-[0.58rem] uppercase tracking-[0.2em]"
                        style={
                          p.use === "professional"
                            ? { backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }
                            : { border: "1px solid var(--mito-gold-faint)", color: "var(--mito-gold-soft)" }
                        }
                      />
                      <EditableText as="h3"  className="mt-3 text-[1.2rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}>{p.name}</EditableText>
                      <EditableText as="p" translationKey={p.subtitle.translationKey}  className="mt-1 text-[0.85rem]" style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)", fontWeight: 300 }}/>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <TechExplainer line={product.line} />
      <WhyMitoderm />
    </div>
  );
}
