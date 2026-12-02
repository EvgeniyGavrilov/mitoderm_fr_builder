import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }

export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-consultation-ed3c35">
      <div className="vtech-consultation-ed3c35__caption">
        <EditableText as="p" className="vtech-consultation-ed3c35__kicker" translationKey="component_ed3c35da867f62e0aedccf55d520301f.kicker" />
        <EditableText as="h2" translationKey="component_ed3c35da867f62e0aedccf55d520301f.title" />
        <EditableText as="p" className="vtech-consultation-ed3c35__body" translationKey="component_ed3c35da867f62e0aedccf55d520301f.body" />
        <div className="vtech-consultation-ed3c35__actions">
          <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-consultation-ed3c35__action" translationKey="component_ed3c35da867f62e0aedccf55d520301f.action" prefix={<span aria-hidden="true">←</span>} />
        </div>
      </div>
    </section>
  </ComponentLayout>;
}
