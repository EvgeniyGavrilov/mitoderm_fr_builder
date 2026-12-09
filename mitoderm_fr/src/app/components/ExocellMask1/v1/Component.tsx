import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exocell-shot-1" dir="rtl">
    <div className="exocell-shot-1__caption" dir={dir}>
      <p className="exocell-shot-1__kicker"><span>01 / 08</span><bdi dir="ltr">EXOCELL MASK</bdi></p>
      <EditableText as="h1" dir="ltr" translationKey="ExocellMask1.title" />
      <EditableText as="p" className="exocell-shot-1__subtitle" translationKey="ExocellMask1.subtitle" />
      <div className="exocell-shot-1__actions">
        <EditableText as="a" href="/#contact" className="exocell-shot-1__primary" translationKey="ExocellMask1.details" suffix={<span aria-hidden="true">←</span>} />
        <EditableText as="button" type="button" translationKey="ExocellMask1.process" onClick={() => window.scrollBy({ top: window.innerHeight, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })} />
      </div>
    </div>
  </section></ComponentLayout>;
}
