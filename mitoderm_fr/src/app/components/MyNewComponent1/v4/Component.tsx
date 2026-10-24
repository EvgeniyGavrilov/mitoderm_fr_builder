import { ParticleBackground } from "./ParticleBackground";
import { EditableText } from "@app/versioning/EditableText";
import "./Component.css";

export function Component() {
  return (
    <section className="MyNewComponent1-v4 relative isolate grid place-items-center overflow-hidden px-6 py-28 lg:px-10 lg:py-40">
      <div className="MyNewComponent1-v4__scene" aria-hidden="true">
        <div className="MyNewComponent1-v4__halo" />
        <ParticleBackground />
        <div className="MyNewComponent1-v4__orbit MyNewComponent1-v4__orbit--one" />
        <div className="MyNewComponent1-v4__orbit MyNewComponent1-v4__orbit--two" />
        <div className="MyNewComponent1-v4__sphere MyNewComponent1-v4__sphere--one" />
        <div className="MyNewComponent1-v4__sphere MyNewComponent1-v4__sphere--two" />
        <div className="MyNewComponent1-v4__sphere MyNewComponent1-v4__sphere--three" />
      </div>
      <div className="MyNewComponent1-v4__content relative flex w-full max-w-[800px] flex-col items-center text-center">
        <EditableText as="p" translationKey="MyNewComponent1.eyebrow" className="MyNewComponent1-v4__eyebrow" />
        <EditableText as="h2" translationKey="MyNewComponent1.title" className="MyNewComponent1-v4__title" />
        <span className="MyNewComponent1-v4__divider" aria-hidden="true" />
        <EditableText as="p" translationKey="MyNewComponent1.description" className="MyNewComponent1-v4__description" />
      </div>
    </section>
  );
}
