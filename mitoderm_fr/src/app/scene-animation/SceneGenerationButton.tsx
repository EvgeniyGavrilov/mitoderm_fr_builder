import { useState } from 'react';
import { useComponentCatalog } from '../components/registry';
import { sceneGenerationRequest } from './sceneDocument';
import type { AgentOpenContext } from '../agent/RequestContext';

type Props = { componentId: string; version: string; disabled?: boolean; owner?: AgentOpenContext['owner'] };
export function SceneGenerationButton(props: Props) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" disabled={props.disabled} aria-label={`Создать 3D-сцену: ${props.componentId}`} aria-expanded={open && !props.disabled} onClick={() => setOpen(value => !value)}>3D</button>
    {open && !props.disabled && <GenerationOptions {...props} onClose={() => setOpen(false)} />}
  </>;
}
function GenerationOptions({ componentId, version, owner, onClose }: Props & { onClose(): void }) {
  const catalog = useComponentCatalog().filter(item => item.id !== componentId);
  const [referenceId, setReference] = useState(''), [referenceVersion, setReferenceVersion] = useState('');
  const reference = catalog.find(item => item.id === referenceId);
  return <div role="group" aria-label="Создание 3D-сцены">
    <p>Сцена будет создана в компоненте {componentId}. HTML-образец останется без изменений.</p>
    <label>HTML-образец<select value={referenceId} onChange={event => { const item = catalog.find(item => item.id === event.target.value); setReference(event.target.value); setReferenceVersion(item?.defaultVersion ?? ''); }}>
      <option value="">Без образца — по описанию</option>{catalog.map(item => <option key={item.id} value={item.id}>{item.id}</option>)}
    </select></label>
    {reference && <label>Версия HTML-образца<select value={referenceVersion} onChange={event => setReferenceVersion(event.target.value)}>{reference.versions.map(value => <option key={value} value={value}>{value}</option>)}</select></label>}
    <button type="button" onClick={() => {
      window.dispatchEvent(new CustomEvent('mitoderm-agent-open', { detail: { componentId, version, ...(owner ? { owner } : {}), sceneGeneration: sceneGenerationRequest(componentId, version, reference ? { componentId: reference.id, version: referenceVersion } : undefined) } }));
      onClose();
    }}>Открыть создание сцены в чате</button>
    <button type="button" onClick={onClose}>Отмена</button>
  </div>;
}
