import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exotech-shot-4" dir="rtl">
    <div className="exotech-shot-4__caption" dir={dir}>
      <p className="exotech-shot-4__kicker"><span>04 / 08</span><bdi dir="ltr">EXOTECH GEL</bdi></p>
      <EditableText as="h2" translationKey="ExotechGel4.title" />
      <EditableText as="p" className="exotech-shot-4__description" translationKey="ExotechGel4.description" />
    </div>
  </section></ComponentLayout>;
}
