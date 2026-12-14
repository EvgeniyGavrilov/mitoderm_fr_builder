import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export function Component({ id }: { id?: string }) {
  return (
    <ComponentLayout>
      <section id={id} className="biospicule-scene-9b5f9a">
        <div className="biospicule-scene-9b5f9a__intro">
          <EditableText as="span" className="biospicule-scene-9b5f9a__kicker" dir="ltr" translationKey="component_9b5f9a65422ab6761f789668b849bc51.label" />
          <EditableText as="h2" dir="ltr" translationKey="component_9b5f9a65422ab6761f789668b849bc51.title" />
          <EditableText as="p" translationKey="component_9b5f9a65422ab6761f789668b849bc51.story" />
          <EditableText as="a" className="biospicule-scene-9b5f9a__link" href="#line-biospicule" translationKey="component_9b5f9a65422ab6761f789668b849bc51.select" suffix={<span aria-hidden="true">↘</span>} />
        </div>
      </section>
    </ComponentLayout>
  );
}
