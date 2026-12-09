import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exocell-shot-8" dir="rtl">
    <div className="exocell-shot-8__caption" dir={dir}>
      <p className="exocell-shot-8__kicker"><span>08 / 08</span><bdi dir="ltr">EXOCELL MASK</bdi></p>
      <EditableText as="h2" translationKey="ExocellMask8.title" />
      <EditableText as="p" className="exocell-shot-8__description" translationKey="ExocellMask8.description" />
      <EditableText as="a" href="#exocell-mask-overview" className="exocell-shot-8__link" translationKey="ExocellMask8.link" />
    </div>
  </section></ComponentLayout>;
}
