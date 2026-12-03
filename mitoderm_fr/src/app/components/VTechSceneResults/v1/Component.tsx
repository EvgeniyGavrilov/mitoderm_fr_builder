import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { useLang } from '@i18n/i18n';
import './Component.css';

export interface Props { id?: string }
export function Component({ id }: Props) {
  const { t } = useLang();
  return <ComponentLayout>
    <section id={id} className="vtech-results-e20d3b">
      <div className="vtech-results-e20d3b__panel">
        <EditableText as="p" className="vtech-results-e20d3b__kicker" translationKey="VTechSceneResults.kicker" />
        <h2><EditableText translationKey="VTechSceneResults.titleFirst" /><br /><EditableText translationKey="VTechSceneResults.titleSecond" /></h2>
        <EditableText as="p" className="vtech-results-e20d3b__body" translationKey="VTechSceneResults.body" />
        <ul className="vtech-results-e20d3b__facts" aria-label={t('VTechSceneResults.factsLabel')}>
          <li><EditableText translationKey="VTechSceneResults.start" /></li>
          <li><EditableText translationKey="VTechSceneResults.plan" /></li>
          <li><EditableText translationKey="VTechSceneResults.timing" /></li>
        </ul>
        <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-results-e20d3b__action" translationKey="VTechSceneResults.action" prefix={<span aria-hidden="true">←</span>} />
        <EditableText as="p" className="vtech-results-e20d3b__note" translationKey="VTechSceneResults.note" />
      </div>
    </section>
  </ComponentLayout>;
}
