import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-mitopen-shot="8" className="mitopen-shot-8" dir="rtl">
    <div className="mitopen-shot-8__caption" dir={dir}>
      <p className="mitopen-shot-8__kicker"><span dir="ltr">08 / 08</span><bdi dir="ltr">MITOPEN</bdi></p>
      <EditableText as="h2" translationKey="Mitopen8.title" />
      <EditableText as="p" className="mitopen-shot-8__description" translationKey="Mitopen8.description" />
      <EditableText as="a" href="/#contact" className="mitopen-shot-8__link" translationKey="Mitopen8.link" prefix={<span aria-hidden="true">←</span>} />
    </div>
  </section></ComponentLayout>;
}
