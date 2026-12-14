import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string }) {
  return (
    <ComponentLayout>
      <section id={id} className="biospicule-anchor-795dc1">
        <div className="biospicule-anchor-795dc1__intro">
          <EditableText as="span" className="biospicule-anchor-795dc1__kicker" dir="ltr" translationKey="component_795dc1bf59a73c6de32f79a7809c323b.label" />
          <EditableText as="h2" className="biospicule-anchor-795dc1__title" dir="ltr" translationKey="component_795dc1bf59a73c6de32f79a7809c323b.title" />
          <EditableText as="p" className="biospicule-anchor-795dc1__story" translationKey="component_795dc1bf59a73c6de32f79a7809c323b.story" />
          <EditableText as="a" className="biospicule-anchor-795dc1__link" href="#line-biospicule" translationKey="component_795dc1bf59a73c6de32f79a7809c323b.select" suffix={<span aria-hidden="true">↘</span>} />
        </div>
      </section>
    </ComponentLayout>
  );
}
