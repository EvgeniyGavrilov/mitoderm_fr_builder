import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exonad-shot-8" dir="rtl">
    <div className="exonad-shot-8__caption" dir={dir}>
      <p className="exonad-shot-8__kicker"><span dir="ltr">08 / 08</span><bdi dir="ltr">EXO-NAD</bdi></p>
      <EditableText as="h2" translationKey="Exonad8.title" />
      <EditableText as="p" className="exonad-shot-8__description" translationKey="Exonad8.description" />
      <EditableText as="span" dir="ltr" className="exonad-shot-8__chip" translationKey="Exonad8.link" prefix={<span aria-hidden="true">↓</span>} />
    </div>
  </section></ComponentLayout>;
}
