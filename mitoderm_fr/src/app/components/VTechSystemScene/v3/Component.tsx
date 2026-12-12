import { Scene } from '../Scene';
import versionInfo from './version.json';
import scene from './scene.json';
import "./Component.css";

export function Component({ id }: { id?: string } = {}) {
  return <Scene id={id} document={scene} version={versionInfo.version} />;
}
