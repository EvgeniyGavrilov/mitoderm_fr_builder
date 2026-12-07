import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

const prefix = 'component_717237f6b9832d6b94af07e05e32c906';
export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="renew-shot" dir="rtl">
    <div className="renew-shot__caption">
      <p className="renew-shot__kicker"><span>01 / 08</span><bdi dir="ltr">CELL RENEW 1.5%</bdi></p>
      <EditableText as="h1" dir="ltr" translationKey={`${prefix}.title`} />
      <EditableText as="p" className="renew-shot__subtitle" translationKey={`${prefix}.subtitle`} />
      <div className="renew-shot__actions">
        <EditableText as="a" href="#contact" className="renew-shot__primary" translationKey={`${prefix}.details`} suffix={<span aria-hidden="true">←</span>} />
        <EditableText as="button" type="button" translationKey={`${prefix}.process`} onClick={() => window.scrollBy({ top: window.innerHeight, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })} />
      </div>
    </div>
  </section></ComponentLayout>;
}
