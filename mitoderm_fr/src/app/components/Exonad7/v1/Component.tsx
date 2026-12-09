import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exonad-shot-7" dir="rtl">
    <div className="exonad-shot-7__caption" dir={dir}>
      <p className="exonad-shot-7__kicker"><span dir="ltr">07 / 08</span><bdi dir="ltr">EXO-NAD</bdi></p>
      <EditableText as="h2" translationKey="Exonad7.title" />
      <EditableText as="p" className="exonad-shot-7__description" translationKey="Exonad7.description" />
    </div>
  </section></ComponentLayout>;
}
