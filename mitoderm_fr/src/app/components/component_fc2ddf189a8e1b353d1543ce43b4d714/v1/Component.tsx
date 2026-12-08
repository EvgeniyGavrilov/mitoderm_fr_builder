import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  return <ComponentLayout><section id={id} className="hair-eleventh-shot" dir="rtl">
    <div className="hair-eleventh-shot__caption">
      <p className="hair-eleventh-shot__kicker"><span>11 / 12</span><bdi dir="ltr">EXOSIGNAL HAIR</bdi></p>
      <EditableText as="h2" translationKey="component_fc2ddf189a8e1b353d1543ce43b4d714.title" />
      <EditableText as="p" className="hair-eleventh-shot__description" translationKey="component_fc2ddf189a8e1b353d1543ce43b4d714.description" />
    </div>
  </section></ComponentLayout>;
}
