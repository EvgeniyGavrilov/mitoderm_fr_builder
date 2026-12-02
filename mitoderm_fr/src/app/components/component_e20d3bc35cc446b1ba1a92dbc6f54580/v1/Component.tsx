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
        <EditableText as="p" className="vtech-results-e20d3b__kicker" translationKey="component_e20d3bc35cc446b1ba1a92dbc6f54580.kicker" />
        <h2><EditableText translationKey="component_e20d3bc35cc446b1ba1a92dbc6f54580.titleFirst" /><br /><EditableText translationKey="component_e20d3bc35cc446b1ba1a92dbc6f54580.titleSecond" /></h2>
        <EditableText as="p" className="vtech-results-e20d3b__body" translationKey="component_e20d3bc35cc446b1ba1a92dbc6f54580.body" />
        <ul className="vtech-results-e20d3b__facts" aria-label={t('component_e20d3bc35cc446b1ba1a92dbc6f54580.factsLabel')}>
          <li><EditableText translationKey="component_e20d3bc35cc446b1ba1a92dbc6f54580.start" /></li>
          <li><EditableText translationKey="component_e20d3bc35cc446b1ba1a92dbc6f54580.plan" /></li>
          <li><EditableText translationKey="component_e20d3bc35cc446b1ba1a92dbc6f54580.timing" /></li>
        </ul>
        <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-results-e20d3b__action" translationKey="component_e20d3bc35cc446b1ba1a92dbc6f54580.action" prefix={<span aria-hidden="true">←</span>} />
        <EditableText as="p" className="vtech-results-e20d3b__note" translationKey="component_e20d3bc35cc446b1ba1a92dbc6f54580.note" />
      </div>
    </section>
  </ComponentLayout>;
}
