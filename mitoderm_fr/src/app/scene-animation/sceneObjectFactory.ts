import { createVialObject } from './vialObject';
import * as THREE from 'three';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import fontData from 'three/examples/fonts/helvetiker_regular.typeface.json';
import type { SceneRoot } from './sceneBridge';
import { assetFields, type SceneObjectDefinition } from './sceneObjects';
export function createSceneObject(definition: SceneObjectDefinition): SceneRoot & { dispose(): void } {
  if (definition.kind === 'vial') return createVialObject(definition);
  let values = { x: 0, y: 0, z: 0, size: 1, color: '#72ead0', roughness: .4, metalness: .1, intensity: 30, text: 'WELCOME', depth: .15, ...definition.settings };
  const geometry = () => {
    const size = Number(values.size);
    if (definition.kind === 'sphere') return new THREE.SphereGeometry(size / 2, 32, 20);
    if (definition.kind === 'plane') return new THREE.PlaneGeometry(size, size);
    if (definition.kind === 'torus') return new THREE.TorusGeometry(size / 2, size / 8, 16, 48);
    if (definition.kind === 'cylinder') return new THREE.CylinderGeometry(size / 2, size / 2, size, 32);
    if (definition.kind === 'text') { const result = new TextGeometry(String(values.text), { font: new FontLoader().parse(fontData), size, depth: Number(values.depth), curveSegments: 8 }); result.center(); return result; }
    return new THREE.BoxGeometry(size, size, size);
  };
  const object = definition.kind === 'group' ? new THREE.Group() : definition.kind === 'light' ? new THREE.PointLight() : new THREE.Mesh(geometry(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  object.name = definition.name;
  const write = (next: typeof definition.settings) => {
    const previous = values; values = { ...values, ...next };
    object.position.set(Number(values.x), Number(values.y), Number(values.z));
    if (object instanceof THREE.Mesh) {
      if (previous.size !== values.size || previous.text !== values.text || previous.depth !== values.depth) { object.geometry.dispose(); object.geometry = geometry(); }
      object.material.color.set(String(values.color)); object.material.roughness = Number(values.roughness); object.material.metalness = Number(values.metalness);
    } else if (object instanceof THREE.PointLight) { object.color.set(String(values.color)); object.intensity = Number(values.intensity); }
  };
  write(values);
  return { id: definition.id, name: definition.name, object,
    settings: { fields: assetFields(definition.kind), read: () => Object.fromEntries(assetFields(definition.kind).map(field => [field.key, values[field.key as keyof typeof values]])), write },
    dispose() { object.removeFromParent(); if (object instanceof THREE.Mesh) { object.geometry.dispose(); object.material.dispose(); } },
  };
}
