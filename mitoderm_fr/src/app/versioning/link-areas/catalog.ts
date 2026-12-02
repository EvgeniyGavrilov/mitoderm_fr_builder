import { emptyLayer, isLayer } from './document';
// Public rendering reads bundled files, never an authenticated editor endpoint.
const documents = import.meta.glob('../../components/*/v*/link-areas.json', { eager: true, import: 'default' });
export function bundledLayer(componentId: string, version: string) {
  const value = documents[`../../components/${componentId}/${version}/link-areas.json`];
  return isLayer(value) ? value : emptyLayer();
}
