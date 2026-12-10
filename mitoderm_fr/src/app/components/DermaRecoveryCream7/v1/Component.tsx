import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-derma-recovery-shot="7" className="derma-recovery-shot-7" dir="rtl">
    <div className="derma-recovery-shot-7__caption" dir={dir}>
      <p className="derma-recovery-shot-7__kicker"><span dir="ltr">07 / 08</span><bdi dir="ltr">DERMA RECOVERY CREAM</bdi></p>
      <EditableText as="h2" translationKey="DermaRecoveryCream7.title" />
      <EditableText as="p" className="derma-recovery-shot-7__description" translationKey="DermaRecoveryCream7.description" />
      
    </div>
  </section></ComponentLayout>;
}
