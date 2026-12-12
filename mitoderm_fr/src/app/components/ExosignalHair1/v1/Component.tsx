import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-intro-shot" dir="rtl">
    <div className="hair-intro-shot__caption">
      <p className="hair-intro-shot__kicker"><span>01 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h1" dir="ltr" translationKey="ExosignalHair1.title" />
      <EditableText as="p" className="hair-intro-shot__subtitle" translationKey="ExosignalHair1.subtitle" />
      <div className="hair-intro-shot__actions">
        <EditableText as="a" href="/#contact" className="hair-intro-shot__primary" translationKey="ExosignalHair1.details" suffix={<span aria-hidden="true">←</span>} />
        <EditableText as="button" type="button" translationKey="ExosignalHair1.process" onClick={() => window.scrollBy({ top: window.innerHeight, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })} />
      </div>
    </div>
  </section></ComponentLayout>;
}
