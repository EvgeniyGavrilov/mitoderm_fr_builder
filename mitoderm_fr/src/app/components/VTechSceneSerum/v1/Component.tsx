import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }

export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-serum-ab7b14">
      <div className="vtech-serum-ab7b14__caption">
        <EditableText as="p" dir="ltr" className="vtech-serum-ab7b14__kicker" translationKey="VTechSceneSerum.kicker" />
        <EditableText as="h2" translationKey="VTechSceneSerum.title" />
        <EditableText as="p" className="vtech-serum-ab7b14__body" translationKey="VTechSceneSerum.body" />
      </div>
    </section>
  </ComponentLayout>;
}
