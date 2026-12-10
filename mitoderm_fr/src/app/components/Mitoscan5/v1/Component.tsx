import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-mitoscan-shot="5" className="mitoscan-shot-5" dir="rtl">
    <div className="mitoscan-shot-5__caption" dir={dir}>
      <p className="mitoscan-shot-5__kicker"><span dir="ltr">05 / 08</span><bdi dir="ltr">MITOSCAN</bdi></p>
      <EditableText as="h2" translationKey="Mitoscan5.title" />
      <EditableText as="p" className="mitoscan-shot-5__description" translationKey="Mitoscan5.description" />
      
    </div>
  </section></ComponentLayout>;
}
