import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exonad-shot-2" dir="rtl">
    <div className="exonad-shot-2__caption" dir={dir}>
      <p className="exonad-shot-2__kicker"><span dir="ltr">02 / 08</span><bdi dir="ltr">EXO-NAD</bdi></p>
      <EditableText as="h2" translationKey="Exonad2.title" />
      <EditableText as="p" className="exonad-shot-2__description" translationKey="Exonad2.description" />
      <p className="exonad-shot-2__extra" dir="ltr">1 × 15 ml <span>+</span> 5 × 5 ml <span>+</span> 5 × 5 ml</p>
    </div>
  </section></ComponentLayout>;
}
