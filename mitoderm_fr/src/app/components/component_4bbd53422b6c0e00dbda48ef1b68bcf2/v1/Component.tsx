import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }

export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-pen-4bbd53">
      <div className="vtech-pen-4bbd53__caption">
        <EditableText as="p" dir="ltr" className="vtech-pen-4bbd53__kicker" translationKey="component_4bbd53422b6c0e00dbda48ef1b68bcf2.kicker" />
        <EditableText as="h2" translationKey="component_4bbd53422b6c0e00dbda48ef1b68bcf2.title" />
        <EditableText as="p" className="vtech-pen-4bbd53__body" translationKey="component_4bbd53422b6c0e00dbda48ef1b68bcf2.body" />
      </div>
    </section>
  </ComponentLayout>;
}
