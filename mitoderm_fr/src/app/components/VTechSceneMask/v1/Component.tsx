import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }

export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-mask-5ed77f">
      <div className="vtech-mask-5ed77f__caption">
        <EditableText as="p" dir="ltr" className="vtech-mask-5ed77f__kicker" translationKey="VTechSceneMask.kicker" />
        <EditableText as="h2" translationKey="VTechSceneMask.title" />
        <EditableText as="p" className="vtech-mask-5ed77f__body" translationKey="VTechSceneMask.body" />
        <div className="vtech-mask-5ed77f__actions">
          <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-mask-5ed77f__action" translationKey="VTechSceneMask.action" prefix={<span aria-hidden="true">↓</span>} />
        </div>
      </div>
    </section>
  </ComponentLayout>;
}
