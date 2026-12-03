import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }
export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-kit-fdde64">
      <div className="vtech-kit-fdde64__layout">
        <div className="vtech-kit-fdde64__display">
          <div className="vtech-kit-fdde64__reveal"><EditableText translationKey="VTechSceneKit.reveal" /><span aria-hidden="true">↓</span><EditableText as="span" className="vtech-kit-fdde64__reveal-direct" translationKey="VTechSceneKit.revealDirect" /></div>
        </div>
        <div className="vtech-kit-fdde64__copy">
          <EditableText as="p" className="vtech-kit-fdde64__kicker" translationKey="VTechSceneKit.kicker" />
          <h2><EditableText translationKey="VTechSceneKit.titleFirst" /><br /><EditableText translationKey="VTechSceneKit.titleSecond" /></h2>
          <dl className="vtech-kit-fdde64__contents">
            <div><dt><bdi dir="ltr">5 × 5 ml</bdi></dt><dd><bdi dir="ltr">V-TECH SERUM</bdi><EditableText as="span" translationKey="VTechSceneKit.serum" /></dd></div>
            <div><dt><bdi dir="ltr">5 × 5 ml</bdi></dt><dd><bdi dir="ltr">V-TECH GEL MASK</bdi><EditableText as="span" translationKey="VTechSceneKit.mask" /></dd></div>
          </dl>
          <EditableText as="p" className="vtech-kit-fdde64__separate" translationKey="VTechSceneKit.separate" />
          <div className="vtech-kit-fdde64__actions">
            <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-kit-fdde64__secondary" translationKey="VTechSceneKit.training" prefix={<span aria-hidden="true">↗</span>} />
            <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-kit-fdde64__primary" translationKey="VTechSceneKit.price" prefix={<span aria-hidden="true">←</span>} />
          </div>
          <EditableText as="p" className="vtech-kit-fdde64__note" translationKey="VTechSceneKit.note" />
        </div>
      </div>
    </section>
  </ComponentLayout>;
}
