import { EditableText } from "@app/versioning/EditableText";
import { Link } from "react-router";
import type { Product } from "@data/products";
import "./Component.css";

export type Props = { id?: string; products: readonly Product[] };

export function Component({ id, products }: Props) {
  if (!products.length) return null;
  return (
    <section id={id} className="pt-20 pb-16 lg:pb-24">
      <div className="mx-auto max-w-[1200px] px-6 lg:px-10">
        <EditableText as="h2" translationKey="RelatedProducts.title"  className="mb-8 text-[1.4rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p, index) => (
            <Link
              key={p.id}
              id={id ? `${id}-${index}` : undefined}
              data-scene-item={`product:${p.id}`}
              data-scene-label={p.name}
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
      </div>
    </section>
  );
}
