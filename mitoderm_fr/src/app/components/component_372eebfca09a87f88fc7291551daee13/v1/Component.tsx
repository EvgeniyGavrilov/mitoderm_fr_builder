import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-seventh-shot" dir="rtl">
    <div className="hair-seventh-shot__caption">
      <p className="hair-seventh-shot__kicker"><span>07 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="component_372eebfca09a87f88fc7291551daee13.title" />
      <EditableText as="p" className="hair-seventh-shot__description" translationKey="component_372eebfca09a87f88fc7291551daee13.description" />
    </div>
  </section></ComponentLayout>;
}
