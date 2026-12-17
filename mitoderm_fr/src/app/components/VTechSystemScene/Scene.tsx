import { useState } from 'react';
import { ComponentScene } from '@app/scene-animation/ComponentScene';
import identity from './identity.json';

export function Scene({ id, document, version }: { id?: string; document: unknown; version: string }) {
  const [ready, setReady] = useState(false);
  const [height] = useState(() => window.innerHeight);
  return <section id={id} style={{ height }} data-readiness-provider="scene" data-ready={ready ? 'true' : 'false'}>
    <ComponentScene document={document} instanceId={id} height={height} onReadyChange={setReady}
      source={{ componentId: identity.id, version, sourceFile: `src/app/components/${identity.id}/${version}/scene.json` }} />
  </section>;
}
