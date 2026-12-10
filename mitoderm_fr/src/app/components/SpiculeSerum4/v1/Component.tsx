import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-micro-boost-shot="4" className="micro-boost-shot-4" dir="rtl">
    <div className="micro-boost-shot-4__caption" dir={dir}>
      <p className="micro-boost-shot-4__kicker"><span dir="ltr">04 / 08</span><bdi dir="ltr">MICRO BOOST 10%</bdi></p>
      <EditableText as="h2" translationKey="SpiculeSerum4.title" />
      <EditableText as="p" className="micro-boost-shot-4__description" translationKey="SpiculeSerum4.description" />
      
    </div>
  </section></ComponentLayout>;
}
