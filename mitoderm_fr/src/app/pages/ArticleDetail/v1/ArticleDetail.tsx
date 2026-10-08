import { EditableText } from "@app/versioning/EditableText";
import { useParams, Link, Navigate } from "react-router";
import { motion } from "motion/react";
import { ArrowLeft, Clock } from "lucide-react";
import { articles, getArticle, type ArticleBlock, type ArticleCategory } from "@data/articles";
import { products } from "@data/products";
import { ImageWithFallback } from "@components/ImageWithFallback";
import { useLang } from "@i18n/i18n";
import { JournalKey } from "@pages/Journal";
import { useDocumentMeta } from "@hooks/useDocumentMeta";

const categoryKey: Record<ArticleCategory, JournalKey> = {
  science: "journal.cat.science",
  protocols: "journal.cat.protocols",
  business: "journal.cat.business",
  longevity: "journal.cat.longevity",
};

export function ArticleDetail() {
  const { id } = useParams();
  const { tr } = useLang();
  const article = getArticle(id ?? "");

  useDocumentMeta(article ? tr(article.title) : "", article ? tr(article.excerpt) : undefined);

  if (!article) return <Navigate to="/journal" replace />;

  const more = articles.filter((a) => a.id !== article.id).slice(0, 3);
  const featured = (article.products ?? [])
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div style={{ backgroundColor: "var(--mito-ink)" }}>
      <section
        className="ArticleDetail relative overflow-hidden pt-32 pb-16 lg:pt-40"
        style={{ backgroundColor: "var(--mito-black)" }}
      >
        <div className="relative mx-auto max-w-[820px] px-6 lg:px-10">
          <Link
            to="/journal"
            className="focus-ring mb-8 inline-flex items-center gap-2 text-[0.76rem] uppercase tracking-[0.2em]"
            style={{ color: "var(--mito-gold-soft)" }}
          >
            <ArrowLeft size={15} /> <EditableText translationKey="journal.back" />
          </Link>
          <EditableText as="span"  className="text-[0.68rem] uppercase tracking-[0.24em]" style={{ color: "var(--mito-gold)" }} translationKey={article.kicker ? (article.kicker).translationKey : categoryKey[article.category]} />
          <EditableText as={motion.h1} translationKey={article.title.translationKey}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="mt-5 text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.1]"
            style={{ color: "var(--mito-cream)", fontWeight: 500 }}
          />
          <div className="mt-6 flex items-center gap-4 text-[0.82rem]" style={{ color: "var(--mito-text-quiet)" }}>
            <span className="inline-flex items-center gap-1.5"><Clock size={14} /> {article.readMinutes} <EditableText translationKey="journal.readtime" /></span>
            <EditableText as="span" translationKey={article.date.translationKey} />
            {article.byline && <EditableText as="span" translationKey={article.byline.translationKey} />}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[820px] px-6 lg:px-10">
        <div className="-mt-8 overflow-hidden rounded-3xl" style={{ border: "1px solid var(--mito-gold-line)" }}>
          <ImageWithFallback src={article.image} alt={tr(article.title)} loading="lazy" className="h-[340px] w-full object-cover" />
        </div>

        <article className="py-14">
          {(article.blocks ?? article.body.map((text) => ({ type: "p", text }) as ArticleBlock)).map(
            (block, i) => (
              <Block key={i} block={block} />
            )
          )}
        </article>

        {featured.length > 0 && (
          <section className="pb-6">
            <EditableText as="h2" translationKey="journal.featuredin"
              className="mb-6 text-[0.72rem] uppercase tracking-[0.24em]"
              style={{ color: "var(--mito-gold)" }}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {featured.map((p) => (
                <EditableText as={Link}
                  key={p.id}
                  to={`/product/${p.id}`}
                  className="group focus-ring flex items-center gap-4 rounded-2xl p-4"
                  style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-gold-wash)" }}
                >
                  {p.image && (
                    <img
                      src={p.image}
                      alt=""
                      loading="lazy"
                      className="h-16 w-14 shrink-0 object-contain transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <span>
                    <EditableText as="span"  className="block text-[0.98rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}>
                      {p.name}
                    </EditableText>
                    <EditableText as="span" translationKey={p.subtitle.translationKey}
                      className="mt-1 block text-[0.78rem]"
                      style={{ color: "var(--mito-text-faint)", fontFamily: "var(--font-body)", fontWeight: 300 }}
                    />
                  </span></EditableText>
              ))}
            </div>
          </section>
        )}

        <div
          className="mb-16 mt-10 flex flex-col items-start gap-4 rounded-3xl px-8 py-12"
          style={{ background: "var(--mito-gold-sheet)" }}
        >
          <EditableText as="h2" translationKey="journal.cta.title"  className="text-[1.6rem]" style={{ color: "var(--mito-cream)", fontWeight: 400 }}/>
          <EditableText as="p" translationKey="journal.cta.body"
            className="max-w-lg"
            style={{ color: "var(--mito-text-low)", fontFamily: "var(--font-body)", fontWeight: 300 }}
          />
          <EditableText as={Link} translationKey="cta.kicker"
            to="/#contact"
            className="focus-ring mt-2 inline-flex rounded-full px-7 py-3 text-[0.78rem] uppercase tracking-[0.2em]"
            style={{ backgroundColor: "var(--mito-gold)", color: "var(--mito-on-gold)" }}
          />
        </div>
      </div>

      <section className="pb-24">
        <div className="mx-auto max-w-[1200px] px-6 lg:px-10">
          <EditableText as="h2" translationKey="journal.continue"  className="mb-8 text-[1.4rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {more.map((a) => (
              <Link
                key={a.id}
                to={`/journal/${a.id}`}
                className="group focus-ring flex flex-col overflow-hidden rounded-2xl"
                style={{ backgroundColor: "var(--mito-charcoal)", border: "1px solid var(--mito-gold-wash)" }}
              >
                <div className="h-40 overflow-hidden">
                  <ImageWithFallback
                    src={a.image}
                    alt={tr(a.title)}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5">
                  <EditableText as="h3" translationKey={a.title.translationKey}  className="text-[1.05rem] leading-snug" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

const proseStyle = {
  color: "var(--mito-text-strong)",
  fontFamily: "var(--font-body)",
  fontWeight: 300,
} as const;

/** Paragraphs, subheads and bulleted lists, rendered from the article data. */
function Block({ block }: { block: ArticleBlock }) {
  const { tr } = useLang();

  if (block.type === "h2") {
    return (
      <EditableText as="h2" translationKey={block.text.translationKey}
        className="mb-5 mt-12 text-[1.5rem]"
        style={{ color: "var(--mito-cream)", fontFamily: "var(--font-display)", fontWeight: 400 }}
      />
    );
  }

  if (block.type === "ul") {
    return (
      <ul className="mb-6 space-y-4">
        {block.items.map((it, i) => (
          <li key={i} className="flex gap-4 text-[1.05rem] leading-[1.8]" style={proseStyle}>
            <span
              className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: "var(--mito-gold)" }}
            />
            <EditableText as="span" translationKey={it.translationKey} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <EditableText as="p" translationKey={block.text.translationKey}  className="mb-6 text-[1.08rem] leading-[1.85]" style={proseStyle}/>
  );
}
