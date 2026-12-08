import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-ninth-shot" dir="rtl">
    <div className="hair-ninth-shot__caption">
      <p className="hair-ninth-shot__kicker"><span>09 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="component_69d5d4c1b4ff48a175a9e9e69ef45f87.title" />
      <EditableText as="p" className="hair-ninth-shot__description" translationKey="component_69d5d4c1b4ff48a175a9e9e69ef45f87.description" />
    </div>
  </section></ComponentLayout>;
}
