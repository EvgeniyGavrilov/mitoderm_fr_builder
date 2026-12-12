import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { ComponentScene } from '@app/scene-animation/ComponentScene';
import { useState } from 'react';
import identity from '../identity.json';
import versionInfo from './version.json';
import scene from './scene.json';
import './Component.css';

export function Component({ id }: { id?: string } = {}) {
  const [ready, setReady] = useState(false);
  return <ComponentLayout><section id={id} data-readiness-provider="scene" data-ready={ready ? 'true' : 'false'}>
    <ComponentScene document={scene} instanceId={id} height="100vh" onReadyChange={setReady} source={{
      componentId: identity.id,
      version: versionInfo.version,
      sourceFile: `src/app/components/${identity.id}/${versionInfo.version}/scene.json`,
    }} />
  </section></ComponentLayout>;
}
