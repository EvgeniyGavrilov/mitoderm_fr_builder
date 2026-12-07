import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="renew-sixth-shot" dir="rtl">
    <div className="renew-sixth-shot__caption">
      <p className="renew-sixth-shot__kicker"><span>06 / 08</span><bdi dir="ltr">CELL RENEW 1.5%</bdi></p>
      <EditableText as="h2" translationKey="component_51227c767de101c762bd6f499ae0bd5c.title" />
      <EditableText as="p" className="renew-sixth-shot__description" translationKey="component_51227c767de101c762bd6f499ae0bd5c.description" />
    </div>
  </section></ComponentLayout>;
}
