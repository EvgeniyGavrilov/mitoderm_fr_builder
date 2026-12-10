import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-mitoscan-shot="1" className="mitoscan-shot-1" dir="rtl">
    <div className="mitoscan-shot-1__caption" dir={dir}>
      <p className="mitoscan-shot-1__kicker"><span dir="ltr">01 / 08</span><bdi dir="ltr">MITOSCAN</bdi></p>
      <EditableText as="h1" dir="ltr" translationKey="Mitoscan1.title" />
      <EditableText as="p" className="mitoscan-shot-1__description" translationKey="Mitoscan1.description" />
      <div className="mitoscan-shot-1__actions"><EditableText as="button" type="button" className="mitoscan-shot-1__next" translationKey="Mitoscan1.process" onClick={() => document.querySelector<HTMLElement>('[data-mitoscan-shot="2"]')?.scrollIntoView({ behavior: 'smooth' })} prefix={<span aria-hidden="true">↓</span>} /><EditableText as="a" href="/#contact" className="mitoscan-shot-1__primary" translationKey="Mitoscan1.details" prefix={<span aria-hidden="true">←</span>} /></div>
    </div>
  </section></ComponentLayout>;
}
