import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import './Component.css';

export interface Props { id?: string }
export function Component({ id }: Props) {
  return <ComponentLayout>
    <section id={id} className="vtech-kit-fdde64">
      <div className="vtech-kit-fdde64__layout">
        <div className="vtech-kit-fdde64__display">
          <div className="vtech-kit-fdde64__reveal"><EditableText translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.reveal" /><span aria-hidden="true">↓</span><EditableText as="span" className="vtech-kit-fdde64__reveal-direct" translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.revealDirect" /></div>
        </div>
        <div className="vtech-kit-fdde64__copy">
          <EditableText as="p" className="vtech-kit-fdde64__kicker" translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.kicker" />
          <h2><EditableText translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.titleFirst" /><br /><EditableText translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.titleSecond" /></h2>
          <dl className="vtech-kit-fdde64__contents">
            <div><dt><bdi dir="ltr">5 × 5 ml</bdi></dt><dd><bdi dir="ltr">V-TECH SERUM</bdi><EditableText as="span" translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.serum" /></dd></div>
            <div><dt><bdi dir="ltr">5 × 5 ml</bdi></dt><dd><bdi dir="ltr">V-TECH GEL MASK</bdi><EditableText as="span" translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.mask" /></dd></div>
          </dl>
          <EditableText as="p" className="vtech-kit-fdde64__separate" translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.separate" />
          <div className="vtech-kit-fdde64__actions">
            <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-kit-fdde64__secondary" translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.training" prefix={<span aria-hidden="true">↗</span>} />
            <EditableText as="a" dir="ltr" role="link" aria-disabled="true" className="vtech-kit-fdde64__primary" translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.price" prefix={<span aria-hidden="true">←</span>} />
          </div>
          <EditableText as="p" className="vtech-kit-fdde64__note" translationKey="component_fdde647bdc0e1796f1cb56b0ecb09684.note" />
        </div>
      </div>
    </section>
  </ComponentLayout>;
}
