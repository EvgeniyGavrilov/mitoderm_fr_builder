import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-tenth-shot" dir="rtl">
    <div className="hair-tenth-shot__caption">
      <p className="hair-tenth-shot__kicker"><span>10 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="component_4bda3abcf959cdcb1f597cb065d733f2.title" />
      <EditableText as="p" className="hair-tenth-shot__description" translationKey="component_4bda3abcf959cdcb1f597cb065d733f2.description" />
    </div>
  </section></ComponentLayout>;
}
