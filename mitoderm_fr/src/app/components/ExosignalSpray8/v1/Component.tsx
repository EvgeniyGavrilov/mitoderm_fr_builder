import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="spray-shot-8" dir="rtl">
    <div className="spray-shot-8__caption" dir={dir}>
      <p className="spray-shot-8__kicker"><span dir="ltr">08 / 08</span><bdi dir="ltr">EXOSIGNAL SPRAY</bdi></p>
      <EditableText as="h2" translationKey="ExosignalSpray8.title" />
      <EditableText as="p" className="spray-shot-8__description" translationKey="ExosignalSpray8.description" />
      <EditableText as="a" dir="ltr" href="/#contact" className="spray-shot-8__link" translationKey="ExosignalSpray8.details" prefix={<span aria-hidden="true">↓</span>} />
    </div>
  </section></ComponentLayout>;
}
