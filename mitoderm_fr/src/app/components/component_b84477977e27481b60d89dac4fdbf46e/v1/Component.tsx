import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="renew-third-shot" dir="rtl">
    <div className="renew-third-shot__caption">
      <p className="renew-third-shot__kicker"><span>03 / 08</span><bdi dir="ltr">CELL RENEW 1.5%</bdi></p>
      <EditableText as="h2" translationKey="component_b84477977e27481b60d89dac4fdbf46e.title" />
      <EditableText as="p" className="renew-third-shot__description" translationKey="component_b84477977e27481b60d89dac4fdbf46e.description" />
    </div>
  </section></ComponentLayout>;
}
