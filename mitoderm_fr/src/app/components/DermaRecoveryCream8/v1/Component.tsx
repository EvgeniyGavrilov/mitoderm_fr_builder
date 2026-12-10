import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-derma-recovery-shot="8" className="derma-recovery-shot-8" dir="rtl">
    <div className="derma-recovery-shot-8__caption" dir={dir}>
      <p className="derma-recovery-shot-8__kicker"><span dir="ltr">08 / 08</span><bdi dir="ltr">DERMA RECOVERY CREAM</bdi></p>
      <EditableText as="h2" translationKey="DermaRecoveryCream8.title" />
      <EditableText as="p" className="derma-recovery-shot-8__description" translationKey="DermaRecoveryCream8.description" />
      <EditableText as="a" href="/#contact" className="derma-recovery-shot-8__link" translationKey="DermaRecoveryCream8.link" prefix={<span aria-hidden="true">←</span>} />
    </div>
  </section></ComponentLayout>;
}
