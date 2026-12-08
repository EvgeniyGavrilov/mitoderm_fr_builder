import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-second-shot" dir="rtl">
    <div className="hair-second-shot__caption">
      <p className="hair-second-shot__kicker"><span>02 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="component_7a1c45651b8cf426359a6c277803ca7e.title" />
      <EditableText as="p" className="hair-second-shot__description" translationKey="component_7a1c45651b8cf426359a6c277803ca7e.description" />
    </div>
  </section></ComponentLayout>;
}
