import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-defense-shot="7" className="defense-shot-7" dir="rtl">
    <div className="defense-shot-7__caption" dir={dir}>
      <p className="defense-shot-7__kicker"><span dir="ltr">07 / 08</span><bdi dir="ltr">CELLULAR AGE DEFENSE 2.5%</bdi></p>
      <EditableText as="h2" translationKey="BiospiculeSerumDefense7.title" />
      <EditableText as="p" className="defense-shot-7__description" translationKey="BiospiculeSerumDefense7.description" />
      
    </div>
  </section></ComponentLayout>;
}
