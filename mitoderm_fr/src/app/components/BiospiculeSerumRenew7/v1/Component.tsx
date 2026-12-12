import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="renew-seventh-shot" dir="rtl">
    <div className="renew-seventh-shot__caption">
      <p className="renew-seventh-shot__kicker"><span>07 / 08</span><bdi dir="ltr">CELL RENEW 1.5%</bdi></p>
      <EditableText as="h2" translationKey="BiospiculeSerumRenew7.title" />
      <EditableText as="p" className="renew-seventh-shot__description" translationKey="BiospiculeSerumRenew7.description" />
    </div>
  </section></ComponentLayout>;
}
