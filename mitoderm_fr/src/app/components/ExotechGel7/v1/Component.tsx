import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exotech-shot-7" dir="rtl">
    <div className="exotech-shot-7__caption" dir={dir}>
      <p className="exotech-shot-7__kicker"><span>07 / 08</span><bdi dir="ltr">EXOTECH GEL</bdi></p>
      <EditableText as="h2" translationKey="ExotechGel7.title" />
      <EditableText as="p" className="exotech-shot-7__description" translationKey="ExotechGel7.description" />
    </div>
  </section></ComponentLayout>;
}
