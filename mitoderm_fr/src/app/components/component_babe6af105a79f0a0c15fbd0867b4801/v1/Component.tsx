import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string }) {
  return (
    <ComponentLayout>
      <section id={id} className="biospicule-anchor-babe6a">
        <div className="biospicule-anchor-babe6a__intro">
          <EditableText as="span" className="biospicule-anchor-babe6a__kicker" dir="ltr" translationKey="component_babe6af105a79f0a0c15fbd0867b4801.label" />
          <EditableText as="h2" className="biospicule-anchor-babe6a__title" dir="ltr" translationKey="component_babe6af105a79f0a0c15fbd0867b4801.title" />
          <EditableText as="p" className="biospicule-anchor-babe6a__story" translationKey="component_babe6af105a79f0a0c15fbd0867b4801.story" />
          <EditableText as="a" className="biospicule-anchor-babe6a__link" href="#line-biospicule" translationKey="component_babe6af105a79f0a0c15fbd0867b4801.select" suffix={<span aria-hidden="true">↘</span>} />
        </div>
      </section>
    </ComponentLayout>
  );
}
