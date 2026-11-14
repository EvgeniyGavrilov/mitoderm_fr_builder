import { EditableText } from '@app/versioning/EditableText';
import { lazy, Suspense } from 'react';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import identity from '../identity.json';
import versionInfo from './version.json';
import scene from './scene.json';
import './Component.css';
const PackagingCanvas = lazy(() => import('./PackagingCanvas').then(m => ({ default: m.PackagingCanvas })));
const revision = readSceneDefinition(scene);
const source = { componentId: identity.id, version: versionInfo.version, sourceFile: `src/app/components/${identity.id}/${versionInfo.version}/scene.json` };
export function Component({ id }: { id?: string } = {}) {
  return <section id={id} className="vtech-packaging-scene" aria-label="V-TECH SYSTEM 3D">
    <Suspense fallback={<EditableText as="p" translationKey="component_3bbf792d5047c55b2f236cff71406d2d.loading" />}>
      <PackagingCanvas document={scene} revision={revision} source={source} instanceId={id} fallback={<EditableText as="p" role="status" translationKey="component_3bbf792d5047c55b2f236cff71406d2d.unavailable" />} />
    </Suspense>
  </section>;
}
