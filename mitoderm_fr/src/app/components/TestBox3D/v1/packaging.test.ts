import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createPackaging, dimensions } from './packaging';
import { createSceneBridge } from '@app/scene-animation/sceneBridge';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import document from './scene.json';

it('fits the tray and leaflet inside the open sleeve in the assembled pose', () => {
  expect(dimensions.trayWidth).toBeLessThan(dimensions.innerWidth);
  expect(dimensions.trayHeight).toBeLessThan(dimensions.height);
  expect(dimensions.trayDepth + dimensions.paperThickness + dimensions.paperGap).toBeLessThan(dimensions.innerDepth);
  const kit = createPackaging();
  const sleeve = kit.roots.find(r => r.id === 'sleeve')!.object;
  expect(sleeve.children.map(c => c.userData.sceneObjectId)).not.toContain('top');
  expect(sleeve.children.map(c => c.userData.sceneObjectId)).not.toContain('bottom');
  const tray = kit.roots.find(r => r.id === 'tray')!.object;
  expect(tray.children.filter(c => c.userData.sceneObjectId?.startsWith('vial-'))).toHaveLength(5);
  // Actual geometry must fit too, including cap, print and vial rims.
  const trayBounds = new THREE.Box3().setFromObject(tray);
  expect(trayBounds.max.z).toBeLessThan(dimensions.trayDepth/2 + .001);
  expect(trayBounds.max.y).toBeLessThanOrEqual(dimensions.trayHeight/2 + .001);
  expect(trayBounds.min.y).toBeGreaterThanOrEqual(-dimensions.trayHeight/2 - .001);
  kit.dispose();
});

it('exposes stable independent objects and restores transforms after preview', () => {
  const kit = createPackaging();
  const scene = new THREE.Scene();
  kit.roots.forEach(r => { if (!r.object.parent) scene.add(r.object); });
  const bridge = createSceneBridge(scene, kit.roots, () => {}, { speed: 1, density: 0, particleSize: 1 });
  const ids = bridge.api.objects().map(o => o.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toEqual(expect.arrayContaining(['sleeve', 'tray', 'leaflet']));
  const base = kit.roots.map(r => r.object.position.clone());
  bridge.api.configure({version:1, objects:{}, anchors:[], bindings:[], clips:[{id:'slide',name:'Slide',duration:1000,easing:'linear',frames:[{at:0,values:{y:0}},{at:1,values:{y:6}}]}]});
  bridge.api.setEnabled(true);
  bridge.api.preview('slide', 'tray', 1);
  bridge.prepare(0); bridge.apply();
  expect(kit.roots[1].object.position.y).toBe(6);
  bridge.api.clearPreview(); bridge.api.setEnabled(false); bridge.prepare(1); bridge.apply();
  kit.roots.forEach((r, i) => expect(r.object.position.equals(base[i])).toBe(true));
  expect(readSceneDefinition(document).objects).toEqual([]);
  bridge.dispose(); kit.dispose();
});

it('disposes every owned geometry and material once', () => {
  const kit = createPackaging();
  const resources = new Set<THREE.BufferGeometry | THREE.Material>();
  kit.roots.forEach(r => r.object.traverse(o => {
    if (o instanceof THREE.Mesh) { resources.add(o.geometry); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => resources.add(m)); }
  }));
  const spies = [...resources].map(r => vi.spyOn(r, 'dispose'));
  kit.dispose();
  spies.forEach(spy => expect(spy).toHaveBeenCalledOnce());
});

it('uses surface detail without baked lighting and releases texture resources', () => {
  const kit = createPackaging();
  const textures = new Set<THREE.Texture>();
  kit.roots.forEach(r => r.object.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    if (!(o.material instanceof THREE.MeshPhysicalMaterial)) expect(o.castShadow).toBe(true);
    expect(o.receiveShadow).toBe(true);
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    materials.forEach(m => Object.values(m).forEach(v => { if (v instanceof THREE.Texture) textures.add(v); }));
  }));
  expect(textures.size).toBeGreaterThanOrEqual(3);
  textures.forEach(t => {
    expect(t.colorSpace).toBe(THREE.NoColorSpace);
    expect(t.image.width).toBeLessThanOrEqual(256);
  });
  const spies = [...textures].map(t => vi.spyOn(t, 'dispose'));
  kit.dispose(); spies.forEach(s => expect(s).toHaveBeenCalledOnce());
});
