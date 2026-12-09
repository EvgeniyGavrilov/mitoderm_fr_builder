import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exonad-shot-1" dir="rtl">
    <div className="exonad-shot-1__caption" dir={dir}>
      <p className="exonad-shot-1__kicker"><span dir="ltr">01 / 08</span><bdi dir="ltr">EXO-NAD</bdi></p>
      <EditableText as="h1" translationKey="Exonad1.title" />
      <EditableText as="p" className="exonad-shot-1__description" translationKey="Exonad1.description" />
      <div className="exonad-shot-1__actions"><EditableText as="span" className="exonad-shot-1__next" dir="ltr" translationKey="Exonad1.process" prefix={<span aria-hidden="true">↓</span>} /><EditableText as="span" className="exonad-shot-1__primary" translationKey="Exonad1.open" prefix={<span aria-hidden="true">←</span>} /></div>
    </div>
  </section></ComponentLayout>;
}
