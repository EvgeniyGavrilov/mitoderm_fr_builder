import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const { dir } = useLang();
  return <ComponentLayout><section id={id} className="exonad-shot-3" dir="rtl">
    <div className="exonad-shot-3__caption" dir={dir}>
      <p className="exonad-shot-3__kicker"><span dir="ltr">03 / 08</span><bdi dir="ltr">EXO-NAD</bdi></p>
      <EditableText as="h2" translationKey="Exonad3.title" />
      <EditableText as="p" className="exonad-shot-3__description" translationKey="Exonad3.description" />
      <div className="exonad-shot-3__extra">
        <span className="exonad-shot-3__chip"><span className="exonad-shot-3__number" dir="ltr">01</span><EditableText as="span" translationKey="Exonad3.step1" /></span>
        <span className="exonad-shot-3__chip"><span className="exonad-shot-3__number" dir="ltr">02</span><EditableText as="span" translationKey="Exonad3.step2" /></span>
        <span className="exonad-shot-3__chip"><span className="exonad-shot-3__number" dir="ltr">03</span><EditableText as="span" translationKey="Exonad3.step3" /></span>
      </div>
      <EditableText as="small" className="exonad-shot-3__note" translationKey="Exonad3.note" />
    </div>
  </section></ComponentLayout>;
}
