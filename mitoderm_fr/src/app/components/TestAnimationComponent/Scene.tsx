import { useState } from 'react';
import { ComponentScene } from '@app/scene-animation/ComponentScene';
import identity from './identity.json';

export function Scene({ id, document, version }: { id?: string; document: unknown; version: string }) {
  const [ready, setReady] = useState(false);
  return <section id={id} style={{ height: '100vh' }} data-readiness-provider="scene" data-ready={ready ? 'true' : 'false'}>
    <ComponentScene document={document} instanceId={id} height="100vh" onReadyChange={setReady}
      source={{ componentId: identity.id, version, sourceFile: `src/app/components/${identity.id}/${version}/scene.json` }} />
  </section>;
}
