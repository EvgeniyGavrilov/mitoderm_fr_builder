import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }

export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-pen-4bbd53">
      <div className="vtech-pen-4bbd53__caption">
        <EditableText as="p" dir="ltr" className="vtech-pen-4bbd53__kicker" translationKey="VTechScenePen.kicker" />
        <EditableText as="h2" translationKey="VTechScenePen.title" />
        <EditableText as="p" className="vtech-pen-4bbd53__body" translationKey="VTechScenePen.body" />
      </div>
    </section>
  </ComponentLayout>;
}
