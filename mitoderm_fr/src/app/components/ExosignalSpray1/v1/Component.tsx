import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="spray-shot-1" dir="rtl">
    <div className="spray-shot-1__caption" dir={dir}>
      <p className="spray-shot-1__kicker"><span dir="ltr">01 / 08</span><bdi dir="ltr">EXOSIGNAL SPRAY</bdi></p>
      <EditableText as="h1" translationKey="ExosignalSpray1.title" dir="ltr" />
      <EditableText as="p" className="spray-shot-1__description" translationKey="ExosignalSpray1.description" />
      <div className="spray-shot-1__actions"><EditableText as="span" dir="ltr" className="spray-shot-1__process" translationKey="ExosignalSpray1.process" prefix={<span aria-hidden="true">↓</span>} /><EditableText as="a" dir="ltr" href="/#contact" className="spray-shot-1__primary" translationKey="ExosignalSpray1.details" prefix={<span aria-hidden="true">←</span>} /></div>
    </div>
  </section></ComponentLayout>;
}
