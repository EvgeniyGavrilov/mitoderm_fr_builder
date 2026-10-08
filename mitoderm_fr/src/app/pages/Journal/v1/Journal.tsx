import { EditableText } from "@app/versioning/EditableText";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router";
import { Clock, ArrowUpRight } from "lucide-react";
import { PageHeader } from "@components/PageHeader";
import { ImageWithFallback } from "@components/ImageWithFallback";
import { articles, type ArticleCategory } from "@data/articles";
import { useLang } from "@i18n/i18n";
import { JournalKey } from "./Journal.dict";
import { useDocumentMeta } from "@hooks/useDocumentMeta";

const categoryKey: Record<ArticleCategory, JournalKey> = {
  science: "journal.cat.science",
  protocols: "journal.cat.protocols",
  business: "journal.cat.business",
  longevity: "journal.cat.longevity",
};

type Filter = "all" | ArticleCategory;
const filters: Filter[] = ["all", "science", "protocols", "business", "longevity"];

export function Journal() {
  const { t, tr } = useLang();
  const [active, setActive] = useState<Filter>("all");
  useDocumentMeta(t("journal.title"), t("journal.intro"));

  const filtered = useMemo(
    () => (active === "all" ? articles : articles.filter((a) => a.category === active)),
    [active]
  );

  // An article flagged `featured` leads the page; otherwise the newest does.
  const featured = filtered.find((a) => a.featured) ?? filtered[0];
  const rest = filtered.filter((a) => a.id !== featured?.id);

  return (
    <>
      <PageHeader kicker="journal.kicker" title="journal.title" intro="journal.intro" />

      <section className="py-16 lg:py-24" style={{ backgroundColor: "var(--mito-ink)" }}>
        <div className="mx-auto max-w-[1300px] px-6 lg:px-10">
          <div className="mb-12 flex flex-wrap gap-2">
            {filters.map((c) => {
              const on = c === active;
              const label = c === "all" ? "journal.cat.all" : categoryKey[c];
              return (
                <EditableText as="button"
                  key={c}
                  onClick={() => setActive(c)}
                  className="focus-ring rounded-full px-5 py-2 text-[0.74rem] uppercase tracking-[0.16em] transition-all"
                  style={{
                    border: `1px solid ${on ? "var(--mito-gold)" : "var(--mito-hairline-cream)"}`,
                    backgroundColor: on ? "var(--mito-gold)" : "transparent",
                    color: on ? "var(--mito-on-gold)" : "var(--mito-text-mid)",
                  }}
                 translationKey={label} />
              );
            })}
          </div>

          {featured && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <Link
                to={`/journal/${featured.id}`}
                className="group focus-ring mb-12 grid grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-2"
                style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-gold-line)" }}
              >
                <div className="relative h-72 overflow-hidden lg:h-auto">
                  <ImageWithFallback
                    src={featured.image}
                    alt={tr(featured.title)}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-col justify-center p-8 lg:p-12">
                  <span className="text-[0.68rem] uppercase tracking-[0.24em]" style={{ color: "var(--mito-gold)" }}>
                    <EditableText translationKey="journal.featured" /> ·{" "}
                    <EditableText translationKey={featured.kicker ? (featured.kicker).translationKey : categoryKey[featured.category]} />
                  </span>
                  <EditableText as="h2" translationKey={featured.title.translationKey}  className="mt-4 text-[clamp(1.6rem,2.6vw,2.4rem)] leading-[1.15]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
                  <EditableText as="p" translationKey={featured.excerpt.translationKey}  className="mt-4 text-[1rem] leading-relaxed" style={{ color: "var(--mito-text-low)", fontFamily: "var(--font-body)", fontWeight: 300 }}/>
                  <div className="mt-6 flex items-center gap-4 text-[0.8rem]" style={{ color: "var(--mito-text-quiet)" }}>
                    <span className="inline-flex items-center gap-1.5"><Clock size={14} /> {featured.readMinutes} <EditableText translationKey="journal.readtime" /></span>
                    <EditableText as="span" translationKey={featured.date.translationKey} />
                  </div>
                </div>
              </Link>
            </motion.div>
          )}

          <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((a, i) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
              >
                <Link
                  to={`/journal/${a.id}`}
                  className="group focus-ring flex h-full flex-col overflow-hidden rounded-2xl"
                  style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-gold-wash)" }}
                >
                  <div className="relative h-52 overflow-hidden">
                    <ImageWithFallback
                      src={a.image}
                      alt={tr(a.title)}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <EditableText as="span"  className="text-[0.64rem] uppercase tracking-[0.22em]" style={{ color: "var(--mito-gold)" }} translationKey={a.kicker ? (a.kicker).translationKey : categoryKey[a.category]} />
                    <EditableText as="h3" translationKey={a.title.translationKey}  className="mt-3 text-[1.25rem] leading-snug" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
                    <EditableText as="p" translationKey={a.excerpt.translationKey}  className="mt-3 flex-1 text-[0.9rem] leading-relaxed" style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)", fontWeight: 300 }}/>
                    <div className="mt-5 flex items-center justify-between text-[0.78rem]" style={{ color: "var(--mito-text-quiet)" }}>
                      <span className="inline-flex items-center gap-1.5"><Clock size={13} /> {a.readMinutes} <EditableText translationKey="journal.readtime" /></span>
                      <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" style={{ color: "var(--mito-gold)" }} />
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
