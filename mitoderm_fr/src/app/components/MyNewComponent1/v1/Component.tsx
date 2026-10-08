import { EditableText } from "@app/versioning/EditableText";
import "./Component.css";

export function Component() {
  return (
    <section className="MyNewComponent1 relative isolate grid place-items-center overflow-hidden px-6 py-28 lg:px-10 lg:py-40">
      <div className="MyNewComponent1__scene" aria-hidden="true">
        <div className="MyNewComponent1__halo" />
        <div className="MyNewComponent1__orbit MyNewComponent1__orbit--one" />
        <div className="MyNewComponent1__orbit MyNewComponent1__orbit--two" />
        <div className="MyNewComponent1__sphere MyNewComponent1__sphere--one" />
        <div className="MyNewComponent1__sphere MyNewComponent1__sphere--two" />
        <div className="MyNewComponent1__sphere MyNewComponent1__sphere--three" />
      </div>
      <div className="MyNewComponent1__content relative flex w-full max-w-[800px] flex-col items-center text-center">
        <EditableText as="p" translationKey="MyNewComponent1.eyebrow" className="MyNewComponent1__eyebrow" />
        <EditableText as="h2" translationKey="MyNewComponent1.title" className="MyNewComponent1__title" />
        <span className="MyNewComponent1__divider" aria-hidden="true" />
        <EditableText as="p" translationKey="MyNewComponent1.description" className="MyNewComponent1__description" />
      </div>
    </section>
  );
}
