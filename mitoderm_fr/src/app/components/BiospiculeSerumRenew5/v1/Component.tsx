import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="renew-fifth-shot" dir="rtl">
    <div className="renew-fifth-shot__caption">
      <p className="renew-fifth-shot__kicker"><span>05 / 08</span><bdi dir="ltr">CELL RENEW 1.5%</bdi></p>
      <EditableText as="h2" translationKey="BiospiculeSerumRenew5.title" />
      <EditableText as="p" className="renew-fifth-shot__description" translationKey="BiospiculeSerumRenew5.description" />
    </div>
  </section></ComponentLayout>;
}
