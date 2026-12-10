import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-mitopen-shot="1" className="mitopen-shot-1" dir="rtl">
    <div className="mitopen-shot-1__caption" dir={dir}>
      <p className="mitopen-shot-1__kicker"><span dir="ltr">01 / 08</span><bdi dir="ltr">MITOPEN</bdi></p>
      <EditableText as="h1" dir="ltr" translationKey="Mitopen1.title" />
      <EditableText as="p" className="mitopen-shot-1__description" translationKey="Mitopen1.description" />
      <div className="mitopen-shot-1__actions"><EditableText as="button" type="button" className="mitopen-shot-1__next" translationKey="Mitopen1.process" onClick={() => document.querySelector<HTMLElement>('[data-mitopen-shot="2"]')?.scrollIntoView({ behavior: 'smooth' })} prefix={<span aria-hidden="true">↓</span>} /><EditableText as="a" href="/#contact" className="mitopen-shot-1__primary" translationKey="Mitopen1.details" prefix={<span aria-hidden="true">←</span>} /></div>
    </div>
  </section></ComponentLayout>;
}
