import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-mitopen-shot="3" className="mitopen-shot-3" dir="rtl">
    <div className="mitopen-shot-3__caption" dir={dir}>
      <p className="mitopen-shot-3__kicker"><span dir="ltr">03 / 08</span><bdi dir="ltr">MITOPEN</bdi></p>
      <EditableText as="h2" translationKey="Mitopen3.title" />
      <EditableText as="p" className="mitopen-shot-3__description" translationKey="Mitopen3.description" />
      
    </div>
  </section></ComponentLayout>;
}
