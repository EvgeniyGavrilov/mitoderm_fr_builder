import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }

export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-mask-5ed77f">
      <div className="vtech-mask-5ed77f__caption">
        <EditableText as="p" dir="ltr" className="vtech-mask-5ed77f__kicker" translationKey="component_5ed77fd98e1d4d31f5d9cf061ab28b66.kicker" />
        <EditableText as="h2" translationKey="component_5ed77fd98e1d4d31f5d9cf061ab28b66.title" />
        <EditableText as="p" className="vtech-mask-5ed77f__body" translationKey="component_5ed77fd98e1d4d31f5d9cf061ab28b66.body" />
        <div className="vtech-mask-5ed77f__actions">
          <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-mask-5ed77f__action" translationKey="component_5ed77fd98e1d4d31f5d9cf061ab28b66.action" prefix={<span aria-hidden="true">↓</span>} />
        </div>
      </div>
    </section>
  </ComponentLayout>;
}
