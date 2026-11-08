import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { parseSceneObjects } from './sceneObjects';
import { createSceneObject } from './sceneObjectFactory';
import { createSceneBridge } from './sceneBridge';
import { emptyProject } from './model';

it('validates definitions before allocating geometry and rejects duplicate ids and invalid properties', () => {
  const object = { id: 'asset-box', name: 'Product', kind: 'box', settings: { x: 2, color: '#aabbcc' } };
  expect(parseSceneObjects([object])).toEqual([object]);
  expect(() => parseSceneObjects([object, object])).toThrow();
  expect(() => parseSceneObjects([{ ...object, settings: { size: -1 } }])).toThrow();
  expect(() => parseSceneObjects([{ ...object, settings: { script: 'alert(1)' } }])).toThrow();
});
it('creates and disposes editable geometry, text and lights', () => {
  for (const kind of ['box', 'sphere', 'plane', 'torus', 'cylinder', 'text', 'light', 'group'] as const) {
    const root = createSceneObject({ id: `asset-${kind}`, name: kind, kind, settings: {} });
    root.settings!.write({ x: 3 }); expect(root.object.position.x).toBe(3);
    if (root.object instanceof THREE.Mesh) {
      const previous = root.object.geometry, dispose = vi.spyOn(previous, 'dispose');
      root.settings!.write({ size: 2 }); expect(dispose).toHaveBeenCalledOnce();
      expect(root.object.geometry).not.toBe(previous);
    }
    root.dispose(); expect(root.object.parent).toBeNull();
  }
});
it('registers added objects, preserves authored transforms, emits changes and cleans resources', () => {
  const scene = new THREE.Scene(), bridge = createSceneBridge(scene, [], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  const changed = vi.fn(), unsubscribe = bridge.api.onObjectsChange!(changed);
  bridge.api.addObject!({ id: 'asset-one', name: 'One', kind: 'box', settings: { x: 4 } });
  const object = scene.getObjectByName('One') as THREE.Mesh;
  expect(bridge.api.objects()[0]).toMatchObject({ id: 'asset-one', added: true, channels: expect.arrayContaining(['x', 'opacity', 'roughness']) });
  bridge.api.configure({ ...emptyProject(), objects: { 'asset-one': { x: 2 } } });
  bridge.prepare(0); bridge.apply(); expect(object.position.x).toBe(6);
  bridge.api.writeSettings!('asset-one', { x: 10 });
  bridge.prepare(1); bridge.apply(); expect(object.position.x).toBe(12);
  bridge.api.setEnabled(false); expect(object.position.x).toBe(10);
  expect(bridge.api.addedObjects!()[0].settings.x).toBe(10);
  const dispose = vi.spyOn(object.geometry, 'dispose');
  bridge.api.removeObject!('asset-one'); expect(dispose).toHaveBeenCalledOnce();
  expect(bridge.api.objects()).toEqual([]); expect(changed).toHaveBeenCalledTimes(3);
  unsubscribe(); bridge.dispose(); expect(scene.children).toEqual([]);
});
it('animates adapter properties without changing their baseline and respects stable child ids', () => {
  const scene = new THREE.Scene(), root = new THREE.Group(), child = new THREE.Group();
  child.userData.sceneObjectId = 'label'; root.add(child); scene.add(root);
  let settings = { glow: .4 };
  const bridge = createSceneBridge(scene, [{ id: 'text', name: 'Text', object: root, settings: {
    fields: [{ key: 'glow', label: 'Glow', type: 'number', min: 0, max: 2, step: .01, channel: 'glow' }],
    read: () => ({ ...settings }), write: values => { settings = { ...settings, ...values } as typeof settings; },
  } }], vi.fn(), { speed: 1, density: 100, particleSize: 1 });
  expect(bridge.api.objects().map(object => object.id)).toEqual(['text', 'text/label']);
  expect(bridge.api.objects()[0].channels).toContain('glow');
  bridge.api.configure({ ...emptyProject(), objects: { text: { glow: 1.5 } } });
  for (let frame = 0; frame < 3; frame++) { bridge.prepare(frame); bridge.apply(); expect(settings.glow).toBe(1.5); }
  bridge.api.setEnabled(false); expect(settings.glow).toBe(.4);
  bridge.dispose();
});
