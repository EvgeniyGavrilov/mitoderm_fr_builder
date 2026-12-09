import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exotech-intro-shot" dir="rtl">
    <div className="exotech-intro-shot__caption" dir={dir}>
      <p className="exotech-intro-shot__kicker"><span>01 / 08</span><bdi dir="ltr">EXOTECH GEL</bdi></p>
      <EditableText as="h1" dir="ltr" translationKey="ExotechGel1.title" />
      <EditableText as="p" className="exotech-intro-shot__subtitle" translationKey="ExotechGel1.subtitle" />
      <div className="exotech-intro-shot__actions">
        <EditableText as="a" href="/#contact" className="exotech-intro-shot__primary" translationKey="ExotechGel1.details" suffix={<span aria-hidden="true">←</span>} />
        <EditableText as="button" type="button" translationKey="ExotechGel1.process" onClick={() => window.scrollBy({ top: window.innerHeight, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })} />
      </div>
    </div>
  </section></ComponentLayout>;
}
