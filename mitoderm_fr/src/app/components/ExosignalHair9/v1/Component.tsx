import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-ninth-shot" dir="rtl">
    <div className="hair-ninth-shot__caption">
      <p className="hair-ninth-shot__kicker"><span>09 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="ExosignalHair9.title" />
      <EditableText as="p" className="hair-ninth-shot__description" translationKey="ExosignalHair9.description" />
    </div>
  </section></ComponentLayout>;
}
