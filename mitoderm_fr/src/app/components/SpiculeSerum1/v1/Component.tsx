import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-micro-boost-shot="1" className="micro-boost-shot-1" dir="rtl">
    <div className="micro-boost-shot-1__caption" dir={dir}>
      <p className="micro-boost-shot-1__kicker"><span dir="ltr">01 / 08</span><bdi dir="ltr">MICRO BOOST 10%</bdi></p>
      <EditableText as="h1" dir="ltr" translationKey="SpiculeSerum1.title" />
      <EditableText as="p" className="micro-boost-shot-1__description" translationKey="SpiculeSerum1.description" />
      <div className="micro-boost-shot-1__actions"><EditableText as="button" type="button" className="micro-boost-shot-1__next" translationKey="SpiculeSerum1.process" onClick={() => document.querySelector<HTMLElement>('[data-micro-boost-shot="2"]')?.scrollIntoView({ behavior: 'smooth' })} prefix={<span aria-hidden="true">↓</span>} /><EditableText as="a" href="/#contact" className="micro-boost-shot-1__primary" translationKey="SpiculeSerum1.details" prefix={<span aria-hidden="true">←</span>} /></div>
    </div>
  </section></ComponentLayout>;
}
