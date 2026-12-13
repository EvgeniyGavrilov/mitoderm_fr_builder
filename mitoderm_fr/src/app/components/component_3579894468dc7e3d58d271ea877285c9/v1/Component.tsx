import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { ComponentScene } from '@app/scene-animation/ComponentScene';
import identity from '../identity.json';
import versionInfo from './version.json';
import scene from './scene.json';
import './Component.css';

export function Component({ id }: { id?: string }) {
  return (
    <ComponentLayout>
      <section id={id}>
        <ComponentScene
          height="100vh"
          document={scene}
          instanceId={id}
          source={{
            componentId: identity.id,
            version: versionInfo.version,
            sourceFile: `src/app/components/${identity.id}/${versionInfo.version}/scene.json`,
          }}
        />
      </section>
    </ComponentLayout>
  );
}
