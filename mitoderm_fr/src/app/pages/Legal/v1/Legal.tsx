import { EditableText } from "@app/versioning/EditableText";
import { motion } from "motion/react";
import { Link, Navigate, useLocation } from "react-router";
import { PageHeader } from "@components/PageHeader";
import { legalDocs, getLegalDoc, type LegalBlock } from "@data/legal";
import { useLang } from "@i18n/i18n";
import { useDocumentMeta } from "@hooks/useDocumentMeta";

/**
 * One template for every legal document. The doc itself lives in
 * `src/app/data/legal.ts` as translatable blocks, so the layout never has to
 * know which notice it is rendering.
 */
export function Legal() {
  // `/legal` (the old footer target) and any unknown tail fall back to privacy.
  const slug = useLocation().pathname.split("/").filter(Boolean).pop();
  const { tr } = useLang();
  const doc = getLegalDoc(slug) ?? getLegalDoc("privacy");

  useDocumentMeta(doc ? tr(doc.title) : "", doc ? tr(doc.intro) : undefined);

  if (!doc) return <Navigate to="/privacy" replace />;

  return (
    <>
      <PageHeader kicker={doc.kicker.translationKey} title={doc.title.translationKey} intro={doc.intro.translationKey} />

      <section className="py-16 lg:py-24" style={{ backgroundColor: "var(--mito-ink)" }}>
        <div className="mx-auto grid max-w-[1100px] gap-14 px-6 lg:grid-cols-[220px_1fr] lg:px-10">
          {/* Sibling documents, plus the section index of this one */}
          <aside className="lg:sticky lg:top-[110px] lg:self-start">
            <nav className="flex flex-wrap gap-2 lg:flex-col">
              {legalDocs.map((d) => {
                const on = d.slug === doc.slug;
                return (
                  <EditableText as={Link} translationKey={d.kicker.translationKey}
                    key={d.slug}
                    to={`/${d.slug}`}
                    className="focus-ring rounded-full px-4 py-1.5 text-[0.72rem] uppercase tracking-[0.16em] lg:rounded-none lg:border-0 lg:px-0"
                    style={{
                      color: on ? "var(--mito-gold)" : "var(--mito-text-mid)",
                      border: `1px solid ${on ? "var(--mito-gold-rim)" : "var(--mito-hairline)"}`,
                    }}
                  />
                );
              })}
            </nav>

            <ol className="mt-8 hidden space-y-2 lg:block">
              {doc.sections.map((s) => (
                <li key={s.id}>
                  <EditableText as="a" translationKey={s.title.translationKey}
                    href={`#${s.id}`}
                    className="focus-ring text-[0.8rem]"
                    style={{ color: "var(--mito-text-quiet)", fontFamily: "var(--font-body)", fontWeight: 300 }}
                  />
                </li>
              ))}
            </ol>
          </aside>

          <div>
            <EditableText as="p" translationKey={doc.updated.translationKey}
              className="mb-12 text-[0.78rem] uppercase tracking-[0.2em]"
              style={{ color: "var(--mito-gold-soft)", fontFamily: "var(--font-body)" }}
            />

            <div className="space-y-14">
              {doc.sections.map((s, i) => (
                <motion.article
                  key={s.id}
                  id={s.id}
                  initial={{ opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.6, delay: Math.min(i, 3) * 0.05 }}
                  className="scroll-mt-[110px]"
                >
                  <EditableText as="h2" translationKey={s.title.translationKey}
                    className="text-[1.5rem]"
                    style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)", fontWeight: 400 }}
                  />
                  <span className="mt-4 block h-px w-12" style={{ backgroundColor: "var(--mito-gold)" }} />

                  <div className="mt-6 space-y-5">
                    {s.blocks.map((b, bi) => (
                      <Block key={bi} block={b} />
                    ))}
                  </div>
                </motion.article>
              ))}
            </div>

            <EditableText as={Link} translationKey="catalog.consult"
              to="/#contact"
              className="focus-ring mt-16 inline-flex rounded-full px-7 py-3 text-[0.78rem] uppercase tracking-[0.2em]"
              style={{ backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }}
            />
          </div>
        </div>
      </section>
    </>
  );
}

const bodyStyle = {
  color: "var(--mito-text-body)",
  fontFamily: "var(--font-body)",
  fontWeight: 300,
} as const;

function Block({ block }: { block: LegalBlock }) {
  const { tr } = useLang();

  if (block.type === "ul") {
    return (
      <ul className="space-y-3">
        {block.items.map((it, i) => (
          <li key={i} className="flex gap-3 text-[1rem] leading-relaxed" style={bodyStyle}>
            <span
              className="mt-[0.62em] h-1 w-1 shrink-0 rounded-full"
              style={{ backgroundColor: "var(--mito-gold)" }}
            />
            <EditableText as="span" translationKey={it.translationKey} />
          </li>
        ))}
      </ul>
    );
  }

  if (block.type === "link") {
    return (
      <p className="text-[1rem] leading-relaxed" style={bodyStyle}>
        <EditableText translationKey={block.text.translationKey} />{" "}
        <EditableText as="a" translationKey={block.label.translationKey}
          href={block.href}
          target={block.href.startsWith("http") ? "_blank" : undefined}
          rel={block.href.startsWith("http") ? "noreferrer noopener" : undefined}
          className="focus-ring underline"
          style={{ color: "var(--mito-gold)" }}
        />
      </p>
    );
  }

  return (
    <EditableText as="p" translationKey={block.text.translationKey}  className="text-[1rem] leading-relaxed" style={bodyStyle}/>
  );
}
