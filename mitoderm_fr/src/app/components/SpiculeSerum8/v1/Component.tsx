import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-micro-boost-shot="8" className="micro-boost-shot-8" dir="rtl">
    <div className="micro-boost-shot-8__caption" dir={dir}>
      <p className="micro-boost-shot-8__kicker"><span dir="ltr">08 / 08</span><bdi dir="ltr">MICRO BOOST 10%</bdi></p>
      <EditableText as="h2" translationKey="SpiculeSerum8.title" />
      <EditableText as="p" className="micro-boost-shot-8__description" translationKey="SpiculeSerum8.description" />
      <EditableText as="a" href="/#contact" className="micro-boost-shot-8__link" translationKey="SpiculeSerum8.link" prefix={<span aria-hidden="true">←</span>} />
    </div>
  </section></ComponentLayout>;
}
