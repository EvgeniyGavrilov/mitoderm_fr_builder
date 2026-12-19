import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string }) {
  return (
    <ComponentLayout>
      <section id={id} className="biospicule-anchor-babe6a">
        <div className="biospicule-anchor-babe6a__intro">
          <EditableText as="span" className="biospicule-anchor-babe6a__kicker" dir="ltr" translationKey="BiospiculeScene2.label" />
          <EditableText as="h2" className="biospicule-anchor-babe6a__title" dir="ltr" translationKey="BiospiculeScene2.title" />
          <EditableText as="p" className="biospicule-anchor-babe6a__story" translationKey="BiospiculeScene2.story" />
          <EditableText as="a" className="biospicule-anchor-babe6a__link" href="#line-biospicule" translationKey="BiospiculeScene2.select" suffix={<span aria-hidden="true">↘</span>} />
        </div>
      </section>
    </ComponentLayout>
  );
}
