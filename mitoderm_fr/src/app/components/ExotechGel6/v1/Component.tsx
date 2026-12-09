import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exotech-shot-6" dir="rtl">
    <div className="exotech-shot-6__caption" dir={dir}>
      <p className="exotech-shot-6__kicker"><span>06 / 08</span><bdi dir="ltr">EXOTECH GEL</bdi></p>
      <EditableText as="h2" translationKey="ExotechGel6.title" />
      <EditableText as="p" className="exotech-shot-6__description" translationKey="ExotechGel6.description" />
    </div>
  </section></ComponentLayout>;
}
