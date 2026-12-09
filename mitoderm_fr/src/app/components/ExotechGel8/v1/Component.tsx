import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exotech-shot-8" dir="rtl">
    <div className="exotech-shot-8__caption" dir={dir}>
      <p className="exotech-shot-8__kicker"><span>08 / 08</span><bdi dir="ltr">EXOTECH GEL</bdi></p>
      <EditableText as="h2" translationKey="ExotechGel8.title" />
      <EditableText as="p" className="exotech-shot-8__description" translationKey="ExotechGel8.description" />
      <EditableText as="a" href="#root" className="exotech-shot-8__link" translationKey="ExotechGel8.link" />
    </div>
  </section></ComponentLayout>;
}
