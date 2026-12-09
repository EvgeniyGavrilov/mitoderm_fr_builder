import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="spray-shot-5" dir="rtl">
    <div className="spray-shot-5__caption" dir={dir}>
      <p className="spray-shot-5__kicker"><span dir="ltr">05 / 08</span><bdi dir="ltr">EXOSIGNAL SPRAY</bdi></p>
      <EditableText as="h2" translationKey="ExosignalSpray5.title" />
      <EditableText as="p" className="spray-shot-5__description" translationKey="ExosignalSpray5.description" />
      
    </div>
  </section></ComponentLayout>;
}
