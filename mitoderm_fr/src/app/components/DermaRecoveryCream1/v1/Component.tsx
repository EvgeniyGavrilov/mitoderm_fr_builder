import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-derma-recovery-shot="1" className="derma-recovery-shot-1" dir="rtl">
    <div className="derma-recovery-shot-1__caption" dir={dir}>
      <p className="derma-recovery-shot-1__kicker"><span dir="ltr">01 / 08</span><bdi dir="ltr">DERMA RECOVERY CREAM</bdi></p>
      <EditableText as="h1" dir="ltr" translationKey="DermaRecoveryCream1.title" />
      <EditableText as="p" className="derma-recovery-shot-1__description" translationKey="DermaRecoveryCream1.description" />
      <div className="derma-recovery-shot-1__actions"><EditableText as="button" type="button" className="derma-recovery-shot-1__next" translationKey="DermaRecoveryCream1.process" onClick={() => document.querySelector<HTMLElement>('[data-derma-recovery-shot="2"]')?.scrollIntoView({ behavior: 'smooth' })} prefix={<span aria-hidden="true">↓</span>} /><EditableText as="a" href="/#contact" className="derma-recovery-shot-1__primary" translationKey="DermaRecoveryCream1.details" prefix={<span aria-hidden="true">←</span>} /></div>
    </div>
  </section></ComponentLayout>;
}
