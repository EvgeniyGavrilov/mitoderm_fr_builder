import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exocell-shot-5" dir="rtl">
    <div className="exocell-shot-5__caption" dir={dir}>
      <p className="exocell-shot-5__kicker"><span>05 / 08</span><bdi dir="ltr">EXOCELL MASK</bdi></p>
      <EditableText as="h2" translationKey="ExocellMask5.title" />
      <EditableText as="p" className="exocell-shot-5__description" translationKey="ExocellMask5.description" />
    </div>
  </section></ComponentLayout>;
}
