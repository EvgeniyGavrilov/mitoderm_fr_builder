import * as THREE from "three";
import { expect, it } from "vitest";
import { matchCardToForm } from "./cardAlignment";
import { frameStageCamera } from "./envelopeViewport";
import { applyEnvelopePose, envelopePose } from "./envelopeMotion";
import { createSceneBridge } from "@app/scene-animation/sceneBridge";
import { emptyProject } from "@app/scene-animation/model";

it.each(['card', 'camera'])("opening clears the %s preview and keeps the card aligned through editor highlighting", targetId => {
  const scene = new THREE.Scene(), envelope = new THREE.Group(), hinge = new THREE.Group(), frame = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(36, 1200 / 900, .1, 60);
  camera.position.set(0, .25, 10.5); camera.lookAt(0, .15, 0);
  const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, .025)); frame.add(card);
  scene.add(envelope, frame, camera); envelope.add(hinge);
  const bridge = createSceneBridge(scene, [{ id: 'card', name: 'Card', object: frame }, { id: 'camera', name: 'Camera', object: camera }], () => {}, { speed: 1, density: 100, particleSize: 1 });
  bridge.api.configure({ ...emptyProject(), clips: [{ id: 'move', name: 'Move', duration: 1000, easing: 'linear', frames: [{ at: 0, values: { x: 0, y: 0, rz: 0 } }, { at: 1, values: { x: 3, y: -2, rz: 45 } }] }] });
  bridge.api.preview('move', targetId, 1); bridge.prepare(0); bridge.apply();
  expect((targetId === 'card' ? frame : camera).position.x).toBe(3);
  bridge.api.emit('invitation:open');
  const viewport = { left: 20, top: 100, width: 1200, height: 900 };
  const form = { left: 430, top: 295, width: 380, height: 510 };
  for (let step = 0; step <= 100; step++) {
    bridge.api.highlight(step % 2 ? 'card' : 'camera');
    bridge.prepare(step * 34);
    const pose = envelopePose(step / 100);
    applyEnvelopePose(envelope, hinge, frame, card, pose);
    matchCardToForm(card, camera, viewport, form, pose.settle);
    bridge.apply(); scene.updateMatrixWorld(true);
    expect(camera.position.toArray()).toEqual([0, .25, 10.5]);
    expect(frame.position.x).toBe(0);
  }
  for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const point = card.localToWorld(new THREE.Vector3(x * 1.725, y * 2.15, .0125)).project(camera);
    expect(viewport.left + (point.x + 1) * viewport.width / 2).toBeCloseTo(form.left + (x + 1) * form.width / 2, 5);
    expect(viewport.top + (1 - point.y) * viewport.height / 2).toBeCloseTo(form.top + (1 - y) * form.height / 2, 5);
  }
  bridge.dispose(); card.geometry.dispose(); (card.material as THREE.Material).dispose();
});

it.each([320, 390, 768, 1024, 1440])("preserves the measured form proportions throughout extraction and scaling at %spx", (width) => {
  for (const height of [410, 510, 620]) {
    const camera = new THREE.PerspectiveCamera(36, width / 900, 0.1, 60);
    camera.position.set(0, 0.25, 10.5); camera.lookAt(0, 0.15, 0);
    const viewport = { left: 0, top: 0, width, height: 900 };
    const form = { left: 20, top: 150, width: Math.min(380, width - 40), height };
    const envelope = new THREE.Group(), hinge = new THREE.Group(), frame = new THREE.Group();
    const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, 0.025)); frame.add(card);
    let smallestHeight = Infinity, largestHeight = 0;
    for (let step = 0; step <= 100; step++) {
      const pose = envelopePose(step / 100);
      applyEnvelopePose(envelope, hinge, frame, card, pose);
      matchCardToForm(card, camera, viewport, form, pose.settle);
      const cardWidth = 3.45 * card.scale.x, cardHeight = 4.3 * card.scale.y;
      expect(cardWidth / cardHeight).toBeCloseTo(form.width / form.height, 6);
      if (step === 0) { expect(cardWidth).toBeLessThan(4.5); expect(cardHeight).toBeLessThan(2.8); }
      smallestHeight = Math.min(smallestHeight, cardHeight); largestHeight = Math.max(largestHeight, cardHeight);
    }
    expect(largestHeight).toBeGreaterThan(smallestHeight);
  }
});

it.each([320, 390, 768, 1024, 1440])("matches all four visible card corners to the measured form at %spx, including taller translations", (width) => {
  for (const height of [410, 510, 620]) {
    const viewport = { left: 12, top: 120, width, height: 900 };
    const stage = { left: 32, top: 190, width: width - 40, height: 700 };
    const formWidth = Math.min(380, stage.width);
    const form = { left: stage.left + (stage.width - formWidth) / 2, top: stage.top + (stage.height - height) / 2, width: formWidth, height };
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 0.25, width < 768 ? 14 : 10.5); camera.lookAt(0, 0.15, 0);
    frameStageCamera(camera, viewport, stage); camera.updateMatrixWorld(true);
    const frame = new THREE.Group(); frame.position.set(0, -0.2, 0); frame.rotation.z = -0.02;
    const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, 0.025)); frame.add(card);
    matchCardToForm(card, camera, viewport, form, 1); frame.updateMatrixWorld(true);
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const point = card.localToWorld(new THREE.Vector3(x * 1.725, y * 2.15, 0.0125)).project(camera);
      expect(viewport.left + (point.x + 1) * width / 2).toBeCloseTo(form.left + (x + 1) * form.width / 2, 5);
      expect(viewport.top + (1 - point.y) * viewport.height / 2).toBeCloseTo(form.top + (1 - y) * form.height / 2, 5);
    }
  }
});

it.each([.5, .75, 1.25])("matches the form in screen coordinates at editor zoom %s", zoom => {
  const viewport = { left: 40, top: 80, width: 1200 * zoom, height: 900 * zoom };
  const stage = { left: 60, top: 120, width: 1100 * zoom, height: 700 * zoom };
  const form = { left: 300 * zoom, top: 200 * zoom, width: 380 * zoom, height: 510 * zoom };
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 60);
  camera.position.set(0, .25, 10.5); camera.lookAt(0, .15, 0);
  frameStageCamera(camera, viewport, stage);
  const frame = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.3, .025)); frame.add(card);
  matchCardToForm(card, camera, viewport, form, 1); frame.updateMatrixWorld(true);
  for (const [x,y] of [[-1,1],[1,1],[-1,-1],[1,-1]]) {
    const projected = card.localToWorld(new THREE.Vector3(x * 1.725, y * 2.15, .0125)).project(camera);
    expect(viewport.left + (projected.x + 1) * viewport.width / 2).toBeCloseTo(form.left + (x + 1) * form.width / 2, 5);
    expect(viewport.top + (1 - projected.y) * viewport.height / 2).toBeCloseTo(form.top + (1 - y) * form.height / 2, 5);
  }
});
