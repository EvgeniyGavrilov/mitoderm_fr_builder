import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-defense-shot="8" className="defense-shot-8" dir="rtl">
    <div className="defense-shot-8__caption" dir={dir}>
      <p className="defense-shot-8__kicker"><span dir="ltr">08 / 08</span><bdi dir="ltr">CELLULAR AGE DEFENSE 2.5%</bdi></p>
      <EditableText as="h2" translationKey="BiospiculeSerumDefense8.title" />
      <EditableText as="p" className="defense-shot-8__description" translationKey="BiospiculeSerumDefense8.description" />
      <EditableText as="a" href="/#contact" className="defense-shot-8__link" translationKey="BiospiculeSerumDefense8.link" prefix={<span aria-hidden="true">←</span>} />
    </div>
  </section></ComponentLayout>;
}
