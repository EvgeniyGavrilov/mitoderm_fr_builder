import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-fourth-shot" dir="rtl">
    <div className="hair-fourth-shot__caption">
      <p className="hair-fourth-shot__kicker"><span>04 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="ExosignalHair4.title" />
      <EditableText as="p" className="hair-fourth-shot__description" translationKey="ExosignalHair4.description" />
    </div>
  </section></ComponentLayout>;
}
