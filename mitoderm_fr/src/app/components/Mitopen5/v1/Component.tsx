import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-mitopen-shot="5" className="mitopen-shot-5" dir="rtl">
    <div className="mitopen-shot-5__caption" dir={dir}>
      <p className="mitopen-shot-5__kicker"><span dir="ltr">05 / 08</span><bdi dir="ltr">MITOPEN</bdi></p>
      <EditableText as="h2" translationKey="Mitopen5.title" />
      <EditableText as="p" className="mitopen-shot-5__description" translationKey="Mitopen5.description" />
      
    </div>
  </section></ComponentLayout>;
}
