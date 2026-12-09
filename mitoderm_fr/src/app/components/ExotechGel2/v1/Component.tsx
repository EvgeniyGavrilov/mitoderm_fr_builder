import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exotech-second-shot" dir="rtl">
    <div className="exotech-second-shot__caption" dir={dir}>
      <p className="exotech-second-shot__kicker"><span>02 / 08</span><bdi dir="ltr">EXOTECH GEL</bdi></p>
      <EditableText as="h2" translationKey="ExotechGel2.title" />
      <EditableText as="p" className="exotech-second-shot__description" translationKey="ExotechGel2.description" />
    </div>
  </section></ComponentLayout>;
}
