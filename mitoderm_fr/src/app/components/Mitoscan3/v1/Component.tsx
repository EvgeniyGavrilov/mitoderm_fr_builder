import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-mitoscan-shot="3" className="mitoscan-shot-3" dir="rtl">
    <div className="mitoscan-shot-3__caption" dir={dir}>
      <p className="mitoscan-shot-3__kicker"><span dir="ltr">03 / 08</span><bdi dir="ltr">MITOSCAN</bdi></p>
      <EditableText as="h2" translationKey="Mitoscan3.title" />
      <EditableText as="p" className="mitoscan-shot-3__description" translationKey="Mitoscan3.description" />
      
    </div>
  </section></ComponentLayout>;
}
