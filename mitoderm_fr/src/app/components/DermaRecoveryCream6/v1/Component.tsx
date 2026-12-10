import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} data-derma-recovery-shot="6" className="derma-recovery-shot-6" dir="rtl">
    <div className="derma-recovery-shot-6__caption" dir={dir}>
      <p className="derma-recovery-shot-6__kicker"><span dir="ltr">06 / 08</span><bdi dir="ltr">DERMA RECOVERY CREAM</bdi></p>
      <EditableText as="h2" translationKey="DermaRecoveryCream6.title" />
      <EditableText as="p" className="derma-recovery-shot-6__description" translationKey="DermaRecoveryCream6.description" />
      
    </div>
  </section></ComponentLayout>;
}
