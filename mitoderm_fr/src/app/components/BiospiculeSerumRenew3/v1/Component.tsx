import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="renew-third-shot" dir="rtl">
    <div className="renew-third-shot__caption">
      <p className="renew-third-shot__kicker"><span>03 / 08</span><bdi dir="ltr">CELL RENEW 1.5%</bdi></p>
      <EditableText as="h2" translationKey="BiospiculeSerumRenew3.title" />
      <EditableText as="p" className="renew-third-shot__description" translationKey="BiospiculeSerumRenew3.description" />
    </div>
  </section></ComponentLayout>;
}
