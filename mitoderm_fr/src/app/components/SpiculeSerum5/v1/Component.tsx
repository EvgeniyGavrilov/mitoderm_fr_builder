import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-micro-boost-shot="5" className="micro-boost-shot-5" dir="rtl">
    <div className="micro-boost-shot-5__caption" dir={dir}>
      <p className="micro-boost-shot-5__kicker"><span dir="ltr">05 / 08</span><bdi dir="ltr">MICRO BOOST 10%</bdi></p>
      <EditableText as="h2" translationKey="SpiculeSerum5.title" />
      <EditableText as="p" className="micro-boost-shot-5__description" translationKey="SpiculeSerum5.description" />
      
    </div>
  </section></ComponentLayout>;
}
