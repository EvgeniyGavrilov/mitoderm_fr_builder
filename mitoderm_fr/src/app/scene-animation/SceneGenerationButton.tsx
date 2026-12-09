import { sceneGenerationRequest } from './sceneDocument';
import type { AgentOpenContext } from '../agent/RequestContext';

type Props = { componentId: string; version: string; disabled?: boolean; owner?: AgentOpenContext['owner'] };
export function SceneGenerationButton({ componentId, version, disabled, owner }: Props) {
  return <button type="button" disabled={disabled} aria-label={`Создать 3D-сцену: ${componentId}`} title="Создать 3D-сцену" onClick={() => {
    window.dispatchEvent(new CustomEvent('mitoderm-agent-open', { detail: {
      componentId, version, ...(owner ? { owner } : {}), sceneGeneration: sceneGenerationRequest(componentId, version),
    } }));
  }}>3D</button>;
}
