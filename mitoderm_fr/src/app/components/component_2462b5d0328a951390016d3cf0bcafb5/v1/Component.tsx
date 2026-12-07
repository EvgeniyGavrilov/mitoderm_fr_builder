import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="renew-fourth-shot" dir="rtl">
    <div className="renew-fourth-shot__caption">
      <p className="renew-fourth-shot__kicker"><span>04 / 08</span><bdi dir="ltr">CELL RENEW 1.5%</bdi></p>
      <EditableText as="h2" translationKey="component_2462b5d0328a951390016d3cf0bcafb5.title" />
      <EditableText as="p" className="renew-fourth-shot__description" translationKey="component_2462b5d0328a951390016d3cf0bcafb5.description" />
    </div>
  </section></ComponentLayout>;
}
