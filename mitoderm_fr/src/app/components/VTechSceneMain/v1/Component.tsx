import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }

export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-intro-01da6682">
      <div className="vtech-intro-01da6682__caption">
        <EditableText as="h1" dir="ltr" translationKey="VTechSceneMain.title" />
        <EditableText as="p" className="vtech-intro-01da6682__body" translationKey="VTechSceneMain.description" />
        <div className="vtech-intro-01da6682__actions">
          <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-intro-01da6682__next" translationKey="VTechSceneMain.continue" prefix={<span aria-hidden="true">↓</span>} />
          <EditableText as="a" role="link" aria-disabled="true" className="vtech-intro-01da6682__primary" translationKey="VTechSceneMain.inquiry" prefix={<span aria-hidden="true">←</span>} />
        </div>
      </div>
    </section>
  </ComponentLayout>;
}
