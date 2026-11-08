import { ComponentScene } from '@app/scene-animation/ComponentScene';
import identity from '../identity.json';
import versionInfo from './version.json';
import scene from './scene.json';
import "./Component.css";

export function Component({ id }: { id?: string } = {}) {
  return <section id={id} className="min-h-24">
    <ComponentScene document={scene} instanceId={id} source={{ componentId: identity.id, version: versionInfo.version, sourceFile: `src/app/components/${identity.id}/${versionInfo.version}/scene.json` }} />
  </section>;
}
