import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-eighth-shot" dir="rtl">
    <div className="hair-eighth-shot__caption">
      <p className="hair-eighth-shot__kicker"><span>08 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="component_9e29e6784ed989ce932bbbb81b8ba6fb.title" />
      <EditableText as="p" className="hair-eighth-shot__description" translationKey="component_9e29e6784ed989ce932bbbb81b8ba6fb.description" />
    </div>
  </section></ComponentLayout>;
}
