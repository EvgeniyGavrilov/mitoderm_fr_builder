import { EditableText } from "@app/versioning/EditableText";
import { Check } from "lucide-react";
import type { Product } from "@data/products";
import "./Component.css";

export type Props = { id?: string; highlights: Product["highlights"]; withBottomSpacing?: boolean };

export function Component({ id, highlights, withBottomSpacing = true }: Props) {
  return (
    <section id={id} className={`pt-16 lg:pt-24 ${withBottomSpacing ? "pb-16 lg:pb-24" : ""}`}>
      <div className="mx-auto max-w-[1200px] px-6 lg:px-10">
        <EditableText as="h2" translationKey="ProductHighlights.title"  className="text-[1.4rem]" style={{ color: "var(--mito-cream)", fontWeight: 500 }}/>
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {highlights.map((h, index) => (
            <li
              key={h.en}
              id={id ? `${id}-${index}` : undefined}
              data-scene-item={h.translationKey}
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
      </div>
    </section>
  );
}
