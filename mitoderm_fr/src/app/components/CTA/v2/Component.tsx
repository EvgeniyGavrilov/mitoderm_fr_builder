import { useId, useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { EditableInput } from "@app/versioning/EditableInput";
import { EditableText } from "@app/versioning/EditableText";
import "./Component.css";

export function Component() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const headingId = useId();
  const emailId = useId();

  return (
    <section id="contact" data-version="v2" className="mito-cta-v2" aria-labelledby={headingId}>
      <div className="mito-cta-v2__background" aria-hidden="true">
        <div className="mito-cta-v2__aura" />
        <div className="mito-cta-v2__gold" />
        <div className="mito-cta-v2__orbits"><span /><span /><span /></div>
      </div>

      <div className="mito-cta-v2__content">
        <div className="mito-cta-v2__copy">
          <div className="mito-cta-v2__eyebrow">
            <span className="mito-cta-v2__rule" aria-hidden="true" />
            <EditableText as="span" translationKey="cta.kicker" className="mito-cta-v2__kicker" />
          </div>
          <EditableText as="h2" id={headingId} translationKey="cta.title" className="mito-cta-v2__title" />
          <EditableText as="p" translationKey="cta.desc" className="mito-cta-v2__description" />
        </div>

        <div className="mito-cta-v2__action">
          {sent ? (
            <div className="mito-cta-v2__success" role="status" aria-live="polite">
              <span className="mito-cta-v2__check" aria-hidden="true"><Check size={24} /></span>
              <EditableText as="p" translationKey="cta.thanks" />
            </div>
          ) : (
            <form
              aria-labelledby={headingId}
              className="mito-cta-v2__form"
              onSubmit={(event) => {
                event.preventDefault();
                if (email.trim()) setSent(true);
              }}
            >
              <EditableText as="label" htmlFor={emailId} translationKey="cta.placeholder"
                className="mito-cta-v2__label" />
              <EditableInput
                id={emailId}
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholderKey="cta.placeholder"
                className="mito-cta-v2__input focus-ring"
              />
              <EditableText as="button" type="submit" translationKey="cta.button"
                className="mito-cta-v2__button focus-ring"
                suffix={<ArrowUpRight size={20} aria-hidden="true" />}
              />
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
