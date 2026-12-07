import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="renew-eighth-shot" dir="rtl">
    <div className="renew-eighth-shot__caption">
      <p className="renew-eighth-shot__kicker"><span>08 / 08</span><bdi dir="ltr">CELL RENEW 1.5%</bdi></p>
      <EditableText as="h2" translationKey="component_d3456b59c3c25427b17f12f869967fca.title" />
      <EditableText as="p" className="renew-eighth-shot__description" translationKey="component_d3456b59c3c25427b17f12f869967fca.description" />
      <EditableText as="a" href="#" className="renew-eighth-shot__link" translationKey="component_d3456b59c3c25427b17f12f869967fca.link" />
    </div>
  </section></ComponentLayout>;
}
