import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-third-shot" dir="rtl">
    <div className="hair-third-shot__caption">
      <p className="hair-third-shot__kicker"><span>03 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="ExosignalHair3.title" />
      <EditableText as="p" className="hair-third-shot__description" translationKey="ExosignalHair3.description" />
    </div>
  </section></ComponentLayout>;
}
