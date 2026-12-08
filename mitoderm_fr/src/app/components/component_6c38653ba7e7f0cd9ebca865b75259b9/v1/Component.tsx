import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-twelfth-shot" dir="rtl">
    <div className="hair-twelfth-shot__caption">
      <p className="hair-twelfth-shot__kicker"><span>12 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="component_6c38653ba7e7f0cd9ebca865b75259b9.title" />
      <EditableText as="p" className="hair-twelfth-shot__description" translationKey="component_6c38653ba7e7f0cd9ebca865b75259b9.description" />
      <EditableText as="a" className="hair-twelfth-shot__link" href="/#contact" translationKey="component_6c38653ba7e7f0cd9ebca865b75259b9.link" />
    </div>
  </section></ComponentLayout>;
}
