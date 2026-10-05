import { useId } from "react";
import { EditableText } from "@app/versioning/EditableText";
import { useLang } from "@i18n/i18n";
import careImage from "@imports/12.png";
import renewalImage from "@imports/Gel_Packege2.png";
import balanceImage from "@imports/NAD_.png";
import precisionImage from "@imports/Mitopen_2.png";
import ritualImage from "@imports/Gemini_Generated_Image_km7ukykm7ukykm7u.png";
import "./Benefits.css";

const cards = [
  { id: "care", image: careImage, title: "component_f6ead4e15cc0cf64a354e57538800809.care.title", description: "component_f6ead4e15cc0cf64a354e57538800809.care.description" },
  { id: "renewal", image: renewalImage, title: "component_f6ead4e15cc0cf64a354e57538800809.renewal.title", description: "component_f6ead4e15cc0cf64a354e57538800809.renewal.description" },
  { id: "balance", image: balanceImage, title: "component_f6ead4e15cc0cf64a354e57538800809.balance.title", description: "component_f6ead4e15cc0cf64a354e57538800809.balance.description" },
  { id: "precision", image: precisionImage, title: "component_f6ead4e15cc0cf64a354e57538800809.precision.title", description: "component_f6ead4e15cc0cf64a354e57538800809.precision.description" },
  { id: "ritual", image: ritualImage, title: "component_f6ead4e15cc0cf64a354e57538800809.ritual.title", description: "component_f6ead4e15cc0cf64a354e57538800809.ritual.description" },
] as const;

export function Benefits() {
  const headingId = useId();
  const { t } = useLang();
  return (
    <section className="mito-benefits-v1" aria-labelledby={headingId}>
      <div className="relative mx-auto max-w-[1300px] px-6 py-20 lg:px-10 lg:py-28">
        <header className="mb-12 max-w-[760px]">
          <EditableText as="p" translationKey="component_f6ead4e15cc0cf64a354e57538800809.kicker" className="mito-benefits-v1__kicker" />
          <EditableText as="h2" id={headingId} translationKey="component_f6ead4e15cc0cf64a354e57538800809.title" className="mito-benefits-v1__title" />
        </header>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {cards.map((card, index) => (
            <article key={card.id} className="mito-benefits-v1__card min-w-0 lg:col-span-2">
              <div className="mito-benefits-v1__image">
                <span className="mito-benefits-v1__number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <img src={card.image} alt={t(card.title)} width={640} height={480} loading="lazy" decoding="async" />
              </div>
              <div className="p-6 lg:p-7">
                <EditableText as="h3" translationKey={card.title} className="mito-benefits-v1__card-title" />
                <EditableText as="p" translationKey={card.description} className="mito-benefits-v1__description" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

// Keep the generated registry's public contract.
export { Benefits as Component };
