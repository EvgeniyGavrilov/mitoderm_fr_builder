import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }

export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-consultation-ed3c35">
      <div className="vtech-consultation-ed3c35__caption">
        <EditableText as="p" className="vtech-consultation-ed3c35__kicker" translationKey="VTechSceneConsultation.kicker" />
        <EditableText as="h2" translationKey="VTechSceneConsultation.title" />
        <EditableText as="p" className="vtech-consultation-ed3c35__body" translationKey="VTechSceneConsultation.body" />
        <div className="vtech-consultation-ed3c35__actions">
          <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-consultation-ed3c35__action" translationKey="VTechSceneConsultation.action" prefix={<span aria-hidden="true">←</span>} />
        </div>
      </div>
    </section>
  </ComponentLayout>;
}
