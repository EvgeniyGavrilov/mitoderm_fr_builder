import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-sixth-shot" dir="rtl">
    <div className="hair-sixth-shot__caption">
      <p className="hair-sixth-shot__kicker"><span>06 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="component_7da87ef80f82c47127cf4464aec7da93.title" />
      <EditableText as="p" className="hair-sixth-shot__description" translationKey="component_7da87ef80f82c47127cf4464aec7da93.description" />
    </div>
  </section></ComponentLayout>;
}
