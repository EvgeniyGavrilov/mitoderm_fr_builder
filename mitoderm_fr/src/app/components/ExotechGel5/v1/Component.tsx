import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exotech-shot-5" dir="rtl">
    <div className="exotech-shot-5__caption" dir={dir}>
      <p className="exotech-shot-5__kicker"><span>05 / 08</span><bdi dir="ltr">EXOTECH GEL</bdi></p>
      <EditableText as="h2" translationKey="ExotechGel5.title" />
      <EditableText as="p" className="exotech-shot-5__description" translationKey="ExotechGel5.description" />
    </div>
  </section></ComponentLayout>;
}
