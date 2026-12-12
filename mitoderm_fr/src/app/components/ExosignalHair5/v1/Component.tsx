import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-fifth-shot" dir="rtl">
    <div className="hair-fifth-shot__caption">
      <p className="hair-fifth-shot__kicker"><span>05 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="ExosignalHair5.title" />
      <EditableText as="p" className="hair-fifth-shot__description" translationKey="ExosignalHair5.description" />
    </div>
  </section></ComponentLayout>;
}
