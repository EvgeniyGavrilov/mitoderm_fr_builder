import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exocell-shot-2" dir="rtl">
    <div className="exocell-shot-2__caption" dir={dir}>
      <p className="exocell-shot-2__kicker"><span>02 / 08</span><bdi dir="ltr">EXOCELL MASK</bdi></p>
      <EditableText as="h2" translationKey="ExocellMask2.title" />
      <EditableText as="p" className="exocell-shot-2__description" translationKey="ExocellMask2.description" />
    </div>
  </section></ComponentLayout>;
}
