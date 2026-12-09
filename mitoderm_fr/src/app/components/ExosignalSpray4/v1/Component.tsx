import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="spray-shot-4" dir="rtl">
    <div className="spray-shot-4__caption" dir={dir}>
      <p className="spray-shot-4__kicker"><span dir="ltr">04 / 08</span><bdi dir="ltr">EXOSIGNAL SPRAY</bdi></p>
      <EditableText as="h2" translationKey="ExosignalSpray4.title" />
      <EditableText as="p" className="spray-shot-4__description" translationKey="ExosignalSpray4.description" />
      
    </div>
  </section></ComponentLayout>;
}
