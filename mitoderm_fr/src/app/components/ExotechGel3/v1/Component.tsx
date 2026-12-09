import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exotech-third-shot" dir="rtl">
    <div className="exotech-third-shot__caption" dir={dir}>
      <p className="exotech-third-shot__kicker"><span>03 / 08</span><bdi dir="ltr">EXOTECH GEL</bdi></p>
      <EditableText as="h2" translationKey="ExotechGel3.title" />
      <EditableText as="p" className="exotech-third-shot__description" translationKey="ExotechGel3.description" />
    </div>
  </section></ComponentLayout>;
}
