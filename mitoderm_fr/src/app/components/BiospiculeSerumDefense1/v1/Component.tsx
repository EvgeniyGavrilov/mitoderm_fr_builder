import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-defense-shot="1" className="defense-shot-1" dir="rtl">
    <div className="defense-shot-1__caption" dir={dir}>
      <p className="defense-shot-1__kicker"><span dir="ltr">01 / 08</span><bdi dir="ltr">CELLULAR AGE DEFENSE 2.5%</bdi></p>
      <EditableText as="h1" dir="ltr" translationKey="BiospiculeSerumDefense1.title" />
      <EditableText as="p" className="defense-shot-1__description" translationKey="BiospiculeSerumDefense1.description" />
      <div className="defense-shot-1__actions"><EditableText as="button" type="button" className="defense-shot-1__next" translationKey="BiospiculeSerumDefense1.process" onClick={() => document.querySelector<HTMLElement>('[data-defense-shot="2"]')?.scrollIntoView({ behavior: 'smooth' })} prefix={<span aria-hidden="true">↓</span>} /><EditableText as="a" href="/#contact" className="defense-shot-1__primary" translationKey="BiospiculeSerumDefense1.details" prefix={<span aria-hidden="true">←</span>} /></div>
    </div>
  </section></ComponentLayout>;
}
