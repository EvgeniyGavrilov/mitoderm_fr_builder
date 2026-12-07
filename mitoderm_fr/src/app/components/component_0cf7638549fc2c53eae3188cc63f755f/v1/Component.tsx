import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="renew-second-shot" dir="rtl">
    <div className="renew-second-shot__caption">
      <p className="renew-second-shot__kicker"><span>02 / 08</span><bdi dir="ltr">CELL RENEW 1.5%</bdi></p>
      <EditableText as="h2" translationKey="component_0cf7638549fc2c53eae3188cc63f755f.title" />
      <EditableText as="p" className="renew-second-shot__description" translationKey="component_0cf7638549fc2c53eae3188cc63f755f.description" />
    </div>
  </section></ComponentLayout>;
}
