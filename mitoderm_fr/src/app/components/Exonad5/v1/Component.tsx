import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exonad-shot-5" dir="rtl">
    <div className="exonad-shot-5__caption" dir={dir}>
      <p className="exonad-shot-5__kicker"><span dir="ltr">05 / 08</span><bdi dir="ltr">EXO-NAD</bdi></p>
      <EditableText as="h2" translationKey="Exonad5.title" />
      <EditableText as="p" className="exonad-shot-5__description" translationKey="Exonad5.description" />
      <EditableText as="small" className="exonad-shot-5__note" translationKey="Exonad5.note" />
      <EditableText as="span" className="exonad-shot-5__chip" translationKey="Exonad5.leave" />
    </div>
  </section></ComponentLayout>;
}
